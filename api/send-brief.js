'use strict';
// Server-only: sends the dashboard's editable brief through Resend.
// The API key is read from the RESEND_API_KEY environment variable and never
// leaves this function. The browser can choose subject and text only; the
// sender and recipient are fixed here.
//
// Resend test-sender restriction: until a sending domain is verified in
// Resend, mail from onboarding@resend.dev is accepted only for the Resend
// account's own address. Set BRIEF_TO / BRIEF_FROM in Vercel after verifying
// a domain to send elsewhere.

const FROM = process.env.BRIEF_FROM || 'Senate dashboard <onboarding@resend.dev>';
const TO = process.env.BRIEF_TO || 'randall.brown@my.ienyc.edu';
const MAX_SUBJECT = 150;
const MAX_TEXT = 6000;

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function maskAddress(addr) {
  const m = /^([^@]{1,2})[^@]*@(.+)$/.exec(addr);
  return m ? m[1] + '…@' + m[2] : 'the configured inbox';
}

function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return false;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  try { return new URL(origin).host === host; } catch { return false; }
}

async function readJson(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body);
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

module.exports = async function handler(req, res) {
  const keyConfigured = Boolean(process.env.RESEND_API_KEY);

  if (req.method === 'GET') {
    return send(res, 200, { keyConfigured, recipient: maskAddress(TO), from: FROM });
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return send(res, 405, { error: 'Method not allowed.' });
  }
  if (!sameOrigin(req)) return send(res, 403, { error: 'Requests must come from the dashboard itself.' });

  let body;
  try { body = await readJson(req); } catch { return send(res, 400, { error: 'Invalid JSON.' }); }

  const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
  const text = typeof body.text === 'string' ? body.text.replace(/\r\n/g, '\n').trim() : '';
  const draftId = typeof body.draftId === 'string' ? body.draftId : '';
  const scope = body.scope && typeof body.scope === 'object' ? body.scope : {};

  if (!subject || subject.length > MAX_SUBJECT || /[\r\n]/.test(subject)) {
    return send(res, 400, { error: 'Subject is required, one line, up to ' + MAX_SUBJECT + ' characters.' });
  }
  if (!text || text.length > MAX_TEXT) {
    return send(res, 400, { error: 'Message is required, up to ' + MAX_TEXT + ' characters.' });
  }
  if (!/^[a-zA-Z0-9-]{8,64}$/.test(draftId)) return send(res, 400, { error: 'Missing draft ID.' });

  const preview = { from: FROM, to: maskAddress(TO), subject, characters: text.length };
  if (body.dryRun === true) return send(res, 200, { dryRun: true, keyConfigured, preview });
  if (!keyConfigured) return send(res, 503, { error: 'Email is not configured on the server for this environment.' });

  const tag = v => String(v || 'all').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40);
  let r, out;
  try {
    r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + process.env.RESEND_API_KEY,
        'Content-Type': 'application/json',
        'Idempotency-Key': 'senate-brief-' + draftId
      },
      body: JSON.stringify({
        from: FROM,
        to: [TO],
        subject,
        text,
        tags: [
          { name: 'source', value: 'senate_dashboard' },
          { name: 'period', value: tag(scope.period) },
          { name: 'state', value: tag(scope.state) },
          { name: 'settlement', value: tag(scope.settlement) }
        ]
      })
    });
    out = await r.json().catch(() => ({}));
  } catch {
    return send(res, 502, { error: 'Could not reach Resend. Nothing was sent.' });
  }

  if (!r.ok || !out.id) {
    // Pass Resend's own explanation (e.g. the test-recipient restriction), never the key.
    return send(res, r.status >= 400 && r.status < 600 ? r.status : 502, {
      error: typeof out.message === 'string' ? out.message : 'Resend rejected the email.'
    });
  }
  return send(res, 200, { id: out.id, preview });
};
