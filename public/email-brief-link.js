'use strict';
// "Email this view" link for pages without the email panel: opens the map
// overview with the same global filters and jumps to the email panel there.
(function () {
  const KEEP = ['period', 'state', 'settlement', 'psort', 'tsort'];
  function target() {
    const from = new URLSearchParams(location.search), to = new URLSearchParams();
    KEEP.forEach(k => { const v = from.get(k); if (v) to.set(k, v); });
    const q = to.toString();
    return '/' + (q ? '?' + q : '') + '#email-brief';
  }
  function wire() {
    document.querySelectorAll('[data-email-brief-link]').forEach(a => {
      a.href = target();
      // Filters can change after load; refresh the link just before it is used.
      ['pointerdown', 'focus', 'click'].forEach(ev => a.addEventListener(ev, () => { a.href = target(); }));
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire();
})();
