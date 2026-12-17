const headers = { 'Cache-Control': 'no-store' };
const fields = {
  metric: /^(candidate_a_support|undecided_share|expected_turnout)$/,
  period: /^\d{4}-\d{2}-\d{2}$/,
  state: /^(MI|NV|PA|WI)$/,
  settlement: /^(urban|suburban|rural|unknown)$/,
};
const rules = ['R1', 'R2'];
const unavailable = 'The assessment is unavailable.';

function errorResponse(error, status) {
  return Response.json({ error }, { status, headers });
}

function parseAssessment(payload, ruleId) {
  let assessment = payload;
  if (typeof payload?.message === 'string') {
    const message = payload.message.trim();
    try {
      assessment = JSON.parse(message.replace(/^```(?:json)?\s*|\s*```$/gi, ''));
    } catch {
      // The existing n8n workflow returns the agent's answer in a message string.
      const heading = /^[ \t]*(?:[-*][ \t]+)?\**(rule(?: id)?|result|evidence|supporting field(?:\/|\s+or\s+)value)\**[ \t]*:\**[ \t]*/gim;
      const labels = [...message.matchAll(heading)];
      const parts = {};
      for (const [index, match] of labels.entries()) {
        const key = match[1].toLowerCase();
        const field = key.startsWith('rule') ? 'ruleId' : key === 'result' ? 'result' : 'evidence';
        parts[field] = message.slice(match.index + match[0].length, labels[index + 1]?.index)
          .replace(/[*`]/g, '').trim();
      }
      assessment = parts;
    }
  }

  const { result, evidence } = assessment ?? {};
  if (assessment?.ruleId !== ruleId || typeof result !== 'string' || !result.trim()
      || typeof evidence !== 'string' || !evidence.trim()) return null;
  return { ruleId, result: result.trim(), evidence: evidence.trim() };
}

export default {
  async fetch(request) {
    if (request.method !== 'POST') {
      return Response.json({ error: 'Use POST.' }, { status: 405, headers: { ...headers, Allow: 'POST' } });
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

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Greet-Secret': secret },
        body: JSON.stringify({ ruleId, selection, responseFormat: 'Return a JSON object with string fields ruleId, result, and evidence.' }),
        signal: AbortSignal.timeout(30000),
        cache: 'no-store',
        redirect: 'manual',
      });
      if (!response.ok) return errorResponse(unavailable, 502);
      const assessment = parseAssessment(await response.json(), ruleId);
      if (!assessment || Object.values(assessment).some(value => value.includes(secret) || value.includes(url))) {
        return errorResponse(unavailable, 502);
      }
      return Response.json(assessment, { headers });
    } catch {
      return errorResponse(unavailable, 502);
    }
  },
};
