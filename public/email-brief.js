'use strict';
// "Email this view": drafts an editable brief for a campaign research lead from
// the map overview's current global filters (snapshot, state, settlement), using
// the same approved map-data.json export the map reads. Sending goes through
// the server function /api/send-brief, which alone holds the Resend key.
(function () {
  const STATES = { MI: 'Michigan', NV: 'Nevada', PA: 'Pennsylvania', WI: 'Wisconsin' };
  const SEGMENTS = { urban: 'Urban', suburban: 'Suburban', rural: 'Rural', unknown: 'Unknown / unclassified' };
  const $ = id => document.getElementById(id);
  let data = null, lastSearch = null, edited = false, sent = false, draftId = newId(), scope = null;
  // Arriving from another page's "Email this view" link (/?filters#email-brief).
  // Read it now: map.js rewrites the URL without the hash once it loads.
  const openOnArrival = location.hash === '#email-brief';

  function newId() {
    const a = new Uint8Array(12); crypto.getRandomValues(a);
    return Array.from(a, b => b.toString(16).padStart(2, '0')).join('');
  }
  const finite = x => typeof x === 'number' && Number.isFinite(x);
  const dateLabel = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric', year: 'numeric' });
  const shortDate = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' });
  const signed = (x, d) => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(d);
  const lead = m => Math.abs(m) < 1e-6 ? 'Even polling' : (m > 0 ? 'Candidate A' : 'Candidate B') + ' +' + Math.abs(m).toFixed(1) + ' pp';

  function context() {
    const c = window.ProductContext ? ProductContext.read(location.search) : { period: '2028-10-01', state: '', settlement: '' };
    return { period: c.period, state: c.state || '', settlement: c.settlement || '', psort: c.psort, tsort: c.tsort };
  }
  function metric(kpi, date, c) {
    return data.metrics.find(m => m.kpi === kpi && m.snapshot_date === date &&
      (m.state_id || '') === c.state && (m.settlement_type || '') === c.settlement) || null;
  }

  function compose() {
    const c = context();
    const dates = [...new Set(data.metrics.map(m => m.snapshot_date))].sort();
    const priorDate = dates.includes(c.period) ? dates.filter(d => d < c.period).at(-1) || null : null;
    const cur = k => metric(k, c.period, c), pri = k => priorDate ? metric(k, priorDate, c) : null;
    const margin = cur('polling_margin');
    const where = c.state ? STATES[c.state] : 'All qualifying states (MI, NV, PA, WI)';
    const segment = c.settlement ? SEGMENTS[c.settlement] + ' areas' : 'all settlement types';
    scope = { period: c.period, state: c.state || 'all', settlement: c.settlement || 'all', label: where + ' · ' + segment };
    if (!margin || !finite(margin.value)) return { ok: false, reason: 'No approved polling records match this selection (' + scope.label + ', ' + c.period + '). Choose September 1 or October 1, 2028.' };

    const m = margin.value, pm = pri('polling_margin');
    const shift = pm && finite(pm.value) ? m - pm.value : null;
    const und = cur('undecided_share');
    const rows = [
      ['Polling margin (A−B)', 'polling_margin', 2, ' pp'],
      ['Candidate A support', 'candidate_a_support', 1, '%'],
      ['Undecided share', 'undecided_share', 1, '%'],
      ['Expected turnout', 'expected_turnout', 1, '%']
    ].map(([label, k, d, unit]) => {
      const a = cur(k), b = pri(k);
      if (!a || !finite(a.value)) return '• ' + label + ': N/A';
      const now = (k === 'polling_margin' ? signed(a.value, d) : a.value.toFixed(d)) + unit;
      if (!b || !finite(b.value)) return '• ' + label + ': ' + now;
      const then = (k === 'polling_margin' ? signed(b.value, d) : b.value.toFixed(d)) + unit;
      return '• ' + label + ': ' + now + '  (' + shortDate(priorDate) + ': ' + then + ', change ' + signed(a.value - b.value, 2) + ' pp)';
    });

    let finding = lead(m) + ' on ' + dateLabel(c.period);
    finding += shift === null ? ' (no earlier snapshot to compare).' :
      Math.abs(shift) < 1e-6 ? ', unchanged since ' + shortDate(priorDate) + '.' :
      ', a ' + Math.abs(shift).toFixed(2) + ' pp shift toward Candidate ' + (shift > 0 ? 'A' : 'B') + ' since ' + shortDate(priorDate) + '.';
    let why = '';
    if (und && finite(und.value) && Math.abs(m) > 1e-6 && und.value > Math.abs(m)) {
      const ratio = und.value / Math.abs(m);
      why = 'Why it matters: undecided voters (' + und.value.toFixed(1) + '%) outnumber the margin about ' +
        (ratio >= 10 ? Math.round(ratio) : ratio.toFixed(1)) + ' to 1, so this lead is not settled.';
    }

    const link = location.origin + '/' + (window.ProductContext ? ProductContext.href('', c).replace(/^\?/, '?') : location.search);
    const subject = 'Senate 2028 brief: ' + lead(m) + ' · ' + (c.state || 'Cohort') + (c.settlement ? ' ' + c.settlement : '') + ' · ' + shortDate(c.period);
    const lines = [
      'For: campaign research lead',
      'Scope: ' + scope.label,
      'Snapshot: ' + dateLabel(c.period) + (priorDate ? ' (compared with ' + dateLabel(priorDate) + ')' : ''),
      '',
      'Finding: ' + finding,
      why,
      '',
      ...rows,
      '',
      'Based on ' + margin.source_records + ' county records' + (margin.excluded_missing_records ? ' (' + margin.excluded_missing_records + ' excluded as missing)' : '') + '.',
      'Open this view: ' + link,
      '',
      'All figures are synthetic teaching data from the approved senate_v1_kpis export (contract ' + (data.contract_version || 'n/a') + ', exported ' + (data.exported_at || '').slice(0, 10) + '). Candidates A and B are fictional. A lead is not a forecast.'
    ].filter((l, i, a) => !(l === '' && a[i - 1] === ''));
    return { ok: true, subject, text: lines.join('\n').replace(/\n{3,}/g, '\n\n') };
  }

  function setStatus(msg, kind) { const s = $('brief-status'); s.textContent = msg; s.dataset.kind = kind || ''; }
  function syncSend() {
    $('brief-send').disabled = sent || !$('brief-confirm').checked || !$('brief-subject').value.trim() || !$('brief-text').value.trim();
  }
  function fill(force) {
    if (!data || sent) return;
    const search = location.search;
    if (!force && search === lastSearch) return;
    if (!force && edited) { $('brief-stale').hidden = false; return; }
    lastSearch = search;
    const d = compose();
    $('brief-scope').textContent = scope ? scope.label + ' · ' + scope.period : '';
    $('brief-stale').hidden = true;
    if (!d.ok) { $('brief-subject').value = ''; $('brief-text').value = ''; setStatus(d.reason, 'warn'); }
    else { $('brief-subject').value = d.subject; $('brief-text').value = d.text; setStatus('Draft matches the current filters. Edit anything before sending.', ''); }
    edited = false; draftId = newId(); $('brief-confirm').checked = false; syncSend();
  }

  async function sendBrief() {
    if (sent) return;
    const btn = $('brief-send'); btn.disabled = true; btn.textContent = 'Sending…';
    try {
      const r = await fetch('/api/send-brief', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject: $('brief-subject').value, text: $('brief-text').value, draftId, scope })
      });
      const out = await r.json().catch(() => ({}));
      if (!r.ok || !out.id) throw new Error(out.error || 'The server could not send this email.');
      sent = true;
      ['brief-subject', 'brief-text', 'brief-confirm', 'brief-refresh'].forEach(id => { $(id).disabled = true; });
      btn.textContent = 'Sent';
      setStatus('Sent once through Resend. Message ID: ' + out.id + '. Compare it with the copy in the inbox.', 'ok');
    } catch (e) {
      btn.textContent = 'Send one email'; syncSend();
      setStatus('Not sent: ' + e.message, 'error');
    }
  }

  function mount() {
    const host = $('email-brief'); if (!host) return;
    host.innerHTML =
      '<div class="brief-head"><div><div class="eyebrow">Share this view</div><h2>Email a brief to the research lead</h2>' +
      '<p>Drafted from the current filters: <strong id="brief-scope"></strong>. Every word is editable.</p></div>' +
      '<button type="button" id="brief-refresh">Redraft from current filters</button></div>' +
      '<p id="brief-stale" class="brief-stale" hidden>Filters changed since you edited this draft. Redraft to update the figures, or keep your edits.</p>' +
      '<div class="brief-meta"><span>From <b id="brief-from">…</b></span><span>To <b id="brief-to">…</b></span></div>' +
      '<label for="brief-subject">Subject</label><input id="brief-subject" maxlength="150" autocomplete="off">' +
      '<label for="brief-text">Message</label><textarea id="brief-text" rows="16" maxlength="6000"></textarea>' +
      '<p class="brief-rule">Resend test sender: until a domain is verified, this can only reach the Resend account’s own inbox. The API key stays on the server.</p>' +
      '<div class="brief-actions"><label class="brief-check"><input type="checkbox" id="brief-confirm"> I have reviewed the recipient, subject and message</label>' +
      '<button type="button" id="brief-send" disabled>Send one email</button></div>' +
      '<p id="brief-status" class="brief-status" role="status" aria-live="polite" tabindex="-1"></p>';
    $('brief-subject').addEventListener('input', () => { edited = true; syncSend(); });
    $('brief-text').addEventListener('input', () => { edited = true; syncSend(); });
    $('brief-confirm').addEventListener('change', syncSend);
    $('brief-refresh').addEventListener('click', () => fill(true));
    $('brief-send').addEventListener('click', sendBrief);
    // Navigation link: jump to the panel without changing the filter URL.
    const jump = () => {
      // Focus first: focusing during a smooth scroll cancels the scroll.
      (sent ? $('brief-status') : $('brief-subject')).focus({ preventScroll: true });
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const start = scrollY;
      host.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
      // Fallback where smooth scrolling stalls: jump if nothing moved.
      setTimeout(() => { if (scrollY === start && Math.abs(host.getBoundingClientRect().top) > 40) host.scrollIntoView({ block: 'start' }); }, 400);
    };
    document.querySelectorAll('[data-email-brief-link]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); jump(); }));
    if (openOnArrival) {
      // The panel sits inside the map content, which stays hidden until the map loads.
      // Wait for the map and KPI cards above it to render, so the panel stops moving.
      let tries = 0, userMoved = false;
      ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(ev => addEventListener(ev, () => { userMoved = true; }, { once: true, passive: true }));
      const ready = () => host.offsetParent && data && $('kpis') && $('kpis').children.length && document.querySelector('#state-map path');
      const settle = () => { if (!userMoved && Math.abs(host.getBoundingClientRect().top) > 40) host.scrollIntoView({ block: 'start' }); };
      const wait = () => {
        if (ready()) { setTimeout(jump, 100); setTimeout(settle, 1200); }
        else if (++tries < 80) setTimeout(wait, 150);
      };
      wait();
    }
    // map.js keeps the filters in the URL; redraft when they change.
    const check = () => setTimeout(() => fill(false), 0);
    document.addEventListener('change', e => { if (!host.contains(e.target)) check(); });
    document.addEventListener('click', e => { if (!host.contains(e.target)) check(); });
    document.addEventListener('keyup', e => { if (!host.contains(e.target)) check(); });
    // Back/Forward restores earlier filters on the map; redraft for them too.
    addEventListener('popstate', check);

    fetch('/api/send-brief', { headers: { Accept: 'application/json' } })
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(cfg => {
        $('brief-from').textContent = cfg.from; $('brief-to').textContent = cfg.recipient;
        if (!cfg.keyConfigured) setStatus('Email is not configured for this environment (no RESEND_API_KEY). Drafting still works.', 'warn');
      })
      .catch(() => { $('brief-from').textContent = 'server unavailable'; $('brief-to').textContent = 'server unavailable'; });

    fetch('map-data.json?v=1.3.0').then(r => r.json()).then(d => { data = d; fill(true); })
      .catch(() => setStatus('Could not load the approved export, so no draft was made.', 'error'));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
