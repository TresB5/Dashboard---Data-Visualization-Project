import { resultCookie, resultIdPattern } from '../lib/assessment-access.mjs';

const headers = { 'Cache-Control': 'no-store' };
const fields = {
  metric: /^(candidate_a_support|undecided_share|expected_turnout)$/,
  period: /^\d{4}-\d{2}-\d{2}$/,
  state: /^(MI|NV|PA|WI)$/,
  settlement: /^(urban|suburban|rural|unknown)$/,
  county: /^[a-z0-9_-]{1,40}$/i,
};
const rules = ['R1', 'R2'];
const unavailable = 'The assessment is unavailable.';

function errorResponse(error, status) {
  return Response.json({ error }, { status, headers });
}

export default {
  async fetch(request) {
    if (request.method !== 'POST') {
      return Response.json({ error: 'Use POST.' }, { status: 405, headers: { ...headers, Allow: 'POST' } });
    }
    const origin = request.headers.get('origin');
    if (origin && origin !== new URL(request.url).origin) {
      return errorResponse('Submit the assessment from the dashboard.', 403);
    }
    const input = await request.json().catch(() => null);
    const { ruleId, selection } = input ?? {};
    if (!rules.includes(ruleId) || !selection || typeof selection !== 'object' || Array.isArray(selection)
        || Object.entries(selection).some(([field, value]) => !Object.hasOwn(fields, field)
          || (value !== null && (typeof value !== 'string' || value.length > 40
            || (value.trim() !== '' && !fields[field].test(value)))))) {
      return errorResponse('Provide a rule and the dashboard selection.', 400);
    }

    const url = process.env.N8N_GREET_WEBHOOK_URL;
    const secret = process.env.N8N_GREET_WEBHOOK_SECRET;
    if (!url || !secret) return errorResponse(unavailable, 503);
    const sourceRecordId = [
      'dashboard-selection', ...Object.keys(fields).map(field => selection[field]?.trim() || '-'),
    ].join(':');

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Greet-Secret': secret },
        body: JSON.stringify({ sourceRecordId, ruleId, selection }),
        signal: AbortSignal.timeout(30000),
        cache: 'no-store',
        redirect: 'manual',
      });
      if (!response.ok) return errorResponse(unavailable, 502);
      const result = await response.json();
      if (typeof result?.id !== 'string' || !resultIdPattern.test(result.id)
          || result.ruleId !== ruleId || !['ready', 'needs_info'].includes(result.status)) {
        return errorResponse(unavailable, 502);
      }
      const id = result.id.toLowerCase();
      return Response.json({ id }, { headers: { ...headers, 'Set-Cookie': resultCookie(id, secret) } });
    } catch {
      return errorResponse(unavailable, 502);
    }
  },
};
