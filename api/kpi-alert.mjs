import { createHash } from 'node:crypto';
import { generateText, Output } from 'ai';
import { get, put } from '@vercel/blob';
import { z } from 'zod';
import data from '../public/map-data.json' with { type: 'json' };
import { findMetric, previousSnapshot } from '../public/metric-data.mjs';

const threshold = 2;
const scope = 'All qualifying states and settlement types';
const actions = {
  coverage: 'Check the county summaries and input coverage for the selected snapshot.',
  breakdown: 'Review the state and settlement breakdowns for this metric.',
  methods: 'Review the weighting and quality checks before interpreting the figure.',
};
const draftSchema = z.object({
  action: z.enum(Object.keys(actions)),
  body: z.string().trim().min(1).max(800).regex(/^[^0-9%<>]+$/u),
});
const decisionSchema = z.discriminatedUnion('decision', [
  z.strictObject({ id: z.string(), decision: z.literal('approve'), approver: z.string().trim().min(2).max(100) }),
  z.strictObject({ id: z.string(), decision: z.literal('reject') }),
  z.strictObject({ id: z.string(), decision: z.literal('retry') }),
]);
const blobOptions = { access: 'private' };
const emailEndpoint = 'https://dashboard-semantic-model.vercel.app/api/send-brief';
const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

function findAlert(snapshot) {
  const metric = 'undecided_share';
  const dates = [...new Set(data.metrics.map(row => row.snapshot_date))].sort();
  const priorSnapshot = previousSnapshot(dates, snapshot);
  const current = findMetric(data, metric, snapshot, '', '')?.value;
  if (!Number.isFinite(current)) return null;
  const display = current.toFixed(2) + '%';

  if (!priorSnapshot) {
    const levelThreshold = 12;
    if (current < levelThreshold) return null;
    const id = createHash('sha256').update(JSON.stringify([metric, 'first-snapshot-level', levelThreshold, snapshot, current])).digest('hex').slice(0, 32);
    return {
      id, snapshot, scope, current: display,
      summary: `Undecided share reached ${display} on ${snapshot}, meeting the ${levelThreshold}% review threshold.`,
      rule: `Review the first published snapshot when Undecided share is at least ${levelThreshold}%.`,
      subject: 'Review requested: Undecided share met its review threshold',
    };
  }

  const prior = findMetric(data, metric, priorSnapshot, '', '')?.value;
  if (!Number.isFinite(prior) || prior - current < threshold) return null;
  const priorDisplay = prior.toFixed(2) + '%';
  const change = (prior - current).toFixed(2) + ' percentage points';
  const id = createHash('sha256').update(JSON.stringify([metric, threshold, snapshot, priorSnapshot, current, prior])).digest('hex').slice(0, 32);
  return {
    id, snapshot, priorSnapshot, scope, current: display, prior: priorDisplay, change,
    summary: `Undecided share fell ${change}, from ${priorDisplay} on ${priorSnapshot} to ${display} on ${snapshot}.`,
    rule: `A drop of at least ${threshold} percentage points from the prior snapshot.`,
    subject: 'Review requested: Undecided share declined',
  };
}

async function readRecord(path) {
  const blob = await get(path, { ...blobOptions, useCache: false });
  return blob?.statusCode === 200 ? new Response(blob.stream).json() : null;
}

async function writeOnce(path, record) {
  try {
    await put(path, JSON.stringify(record), {
      ...blobOptions, addRandomSuffix: false, allowOverwrite: false, contentType: 'application/json',
    });
    return true;
  } catch (error) {
    if (await readRecord(path)) return false;
    throw error;
  }
}

async function prepareDraft(alert, path) {
  const existing = await readRecord(path);
  if (existing) return existing;
  const { output } = await generateText({
    model: 'google/gemini-2.5-flash-lite',
    output: Output.object({ schema: draftSchema }),
    system: 'Draft a short neutral email opening for the research lead about a synthetic polling data alert. Choose exactly one action from the supplied list. Write a short plain-text body without figures, dates, or factual claims beyond the supplied facts. The server adds the exact figures and selected action. Avoid campaign tactics, causal claims, predictions, and advice about voters.',
    prompt: JSON.stringify({ whatHappened: alert, allowedActions: actions }),
    maxOutputTokens: 512,
    maxRetries: 0,
    abortSignal: AbortSignal.timeout(12000),
  });
  const action = actions[output.action];
  const draft = {
    action,
    subject: alert.subject,
    text: `Hi,\n\n${output.body}\n\n${alert.summary} This covers ${alert.scope.toLowerCase()} in the synthetic dashboard.\n\nProposed action: ${action}\n\nDashboard: https://dashboard-semantic-model.vercel.app/?period=${alert.snapshot}`,
  };
  return await writeOnce(path, draft) ? draft : readRecord(path);
}

async function sendDraft(alert, draft) {
  try {
    const response = await fetch(emailEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: new URL(emailEndpoint).origin,
      },
      body: JSON.stringify({
        subject: draft.subject, text: draft.text, draftId: alert.id.slice(0, 24),
        scope: { period: alert.snapshot, state: 'all', settlement: 'all', label: alert.scope },
      }),
      signal: AbortSignal.timeout(15000),
    });
    const result = await response.json().catch(() => null);
    if (response.ok && result?.id) return { status: 'sent', messageId: result.id };
    console.warn('KPI email sender did not confirm delivery', response.status);
    return { status: 'unconfirmed', httpStatus: response.status };
  } catch (error) {
    console.warn('KPI email sender could not be reached', error?.name);
    return { status: 'unconfirmed' };
  }
}

function canRetry(delivery) {
  // The original handoff lacked Origin, so this pre-send rejection cannot have delivered mail.
  return delivery?.httpStatus === 403 && delivery.protocol === undefined;
}

function pendingDelivery(at) {
  return Date.now() - Date.parse(at) > 60000 ? 'unconfirmed' : 'sending';
}

async function view(alert, path) {
  const draft = await prepareDraft(alert, path + '/draft.json');
  const decision = await readRecord(path + '/decision.json');
  let status = 'pending';

  if (decision?.decision === 'reject') status = 'rejected';
  if (decision?.decision === 'approve') {
    const delivery = await readRecord(path + '/delivery.json');
    if (canRetry(delivery)) {
      const retry = await readRecord(path + '/retry-attempt.json');
      const outcome = retry && await readRecord(path + '/retry-delivery.json');
      status = outcome?.status ?? (retry ? pendingDelivery(retry.at) : 'retryable');
    } else {
      status = delivery?.status ?? pendingDelivery(decision.at);
    }
  }
  return { alert, draft, status, checkedAt: new Date().toISOString() };
}

export default {
  async fetch(request) {
    if (!['GET', 'POST'].includes(request.method)) return json({ error: 'Unsupported method.' }, 405);
    const snapshot = new URL(request.url).searchParams.get('period') ?? data.current_date;
    const alert = findAlert(snapshot);
    if (!alert) return json({ alert: null }, request.method === 'GET' ? 200 : 409);

    const environment = process.env.VERCEL_ENV === 'production' ? 'production' : 'preview';
    const path = `kpi-alerts/${environment}/${alert.id}`;
    try {
      if (request.method === 'GET') return json(await view(alert, path));

      const input = decisionSchema.safeParse(await request.json().catch(() => null));
      if (!input.success || input.data.id !== alert.id) return json({ error: 'Review the current draft and try again.' }, 400);
      if (input.data.decision !== 'reject' && environment !== 'production') {
        return json({ error: 'Email approval is available on the public dashboard.' }, 403);
      }

      const draft = await readRecord(path + '/draft.json');
      if (!draft) return json({ error: 'Open the alert to review its draft first.' }, 409);
      const at = new Date().toISOString();
      if (input.data.decision === 'retry') {
        const decision = await readRecord(path + '/decision.json');
        const delivery = await readRecord(path + '/delivery.json');
        if (decision?.decision !== 'approve' || !canRetry(delivery)) return json(await view(alert, path));
        if (await writeOnce(path + '/retry-attempt.json', { at, approvedAt: decision.at })) {
          const outcome = await sendDraft(alert, draft);
          await writeOnce(path + '/retry-delivery.json', { ...outcome, protocol: 2, at: new Date().toISOString() });
        }
        return json(await view(alert, path));
      }

      const record = input.data.decision === 'approve'
        ? { ...input.data, at, identitySource: 'self-reported name', subject: draft.subject }
        : { ...input.data, at };
      const claimed = await writeOnce(path + '/decision.json', record);
      if (!claimed || record.decision === 'reject') return json(await view(alert, path));

      const delivery = await sendDraft(alert, draft);
      await writeOnce(path + '/delivery.json', { ...delivery, protocol: 2, at: new Date().toISOString() });
      return json(await view(alert, path));
    } catch (error) {
      console.error('KPI alert failed', error?.name, error?.statusCode, error?.message);
      return json({ error: 'The KPI alert could not be updated. Reload to check its saved status.' }, 503);
    }
  },
};
