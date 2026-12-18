(() => {
  const widget = document.querySelector('#kpi-alert');
  if (!widget) return;
  const dialog = widget.querySelector('dialog');
  const trigger = widget.querySelector('.kpi-alert-trigger');
  const dot = widget.querySelector('.kpi-alert-dot');
  const status = dialog.querySelector('[data-alert-status]');
  const review = dialog.querySelector('[data-alert-review]');
  const content = dialog.querySelector('[data-alert-content]');
  const refresh = dialog.querySelector('[data-alert-refresh]');
  const checkedAt = dialog.querySelector('[data-alert-checked]');
  const timeFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'medium' });
  const form = dialog.querySelector('form');
  const approver = form.elements.approver;
  const approverField = form.querySelector('[data-alert-approver]');
  const note = form.querySelector('[data-alert-note]');
  const buttons = [...form.querySelectorAll('button')];
  const [approve, reject, retry] = buttons;
  const savedReviews = new Map();
  const saving = new Set();
  let current;
  let selectedPeriod = new URL(location.href).searchParams.get('period');
  let viewVersion = 0;

  const sharedStatus = {
    pending: 'Shared review is pending.',
    rejected: 'Shared review was rejected.',
    sending: 'Shared approval saved. Email delivery is in progress.',
    retryable: 'Shared approval saved. The email sender rejected the first request before sending.',
    sent: 'Shared approval saved and email sent.',
    unconfirmed: 'Shared approval saved. Email delivery could not be confirmed.',
  };

  function getReview(id) {
    if (savedReviews.has(id)) return savedReviews.get(id);
    try {
      const value = localStorage.getItem('senate-alert-review:' + id);
      if (value === 'approve' || value === 'reject') return value;
    } catch {
      // The page can still remember a choice in memory when storage is unavailable.
    }
    return null;
  }

  function saveReview(id, decision) {
    savedReviews.set(id, decision);
    try { localStorage.setItem('senate-alert-review:' + id, decision); } catch {
      // Keep the in-memory choice for this page.
    }
  }

  function showTrigger(needsReview) {
    widget.hidden = false;
    dot.hidden = !needsReview;
    const label = needsReview ? 'Review polling alert, action needed' : 'Open polling alert';
    trigger.setAttribute('aria-label', label);
    trigger.title = label;
  }

  async function request(period, body) {
    const url = new URL('/api/kpi-alert', location.origin);
    if (period) url.searchParams.set('period', period);
    const response = await fetch(url, body ? {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    } : { cache: 'no-store' });
    const data = await response.json();
    if (!response.ok) throw Error(data.error || 'The review could not be saved.');
    return data;
  }

  function render(data) {
    current = data.alert ? data : undefined;
    if (!current) {
      if (dialog.open) dialog.close();
      widget.hidden = true;
      return;
    }

    const { alert, draft } = data;
    const decision = getReview(alert.id);
    const pending = data.status === 'pending';
    const canRetry = data.status === 'retryable' && decision === 'approve';
    showTrigger(!decision);
    content.hidden = false;
    refresh.hidden = true;
    dialog.querySelector('[data-alert-facts]').textContent = alert.summary;
    dialog.querySelector('[data-alert-scope]').textContent = alert.scope + '. Rule: ' + alert.rule;
    dialog.querySelector('[data-alert-action]').textContent = draft.action;
    dialog.querySelector('[data-alert-subject]').textContent = draft.subject;
    dialog.querySelector('[data-alert-draft]').textContent = draft.text;
    status.textContent = sharedStatus[data.status] || 'Shared review status is unavailable.';
    review.hidden = !decision;
    review.textContent = decision ? 'Your review: ' + (decision === 'approve' ? 'Approved.' : 'Rejected.') : '';
    checkedAt.dateTime = data.checkedAt;
    checkedAt.textContent = timeFormat.format(new Date(data.checkedAt));
    checkedAt.parentElement.hidden = false;

    form.hidden = Boolean(decision) && !canRetry;
    approve.hidden = Boolean(decision);
    reject.hidden = Boolean(decision);
    retry.hidden = !canRetry;
    approverField.hidden = !pending || Boolean(decision);
    approver.required = !approverField.hidden;
    note.textContent = canRetry
      ? 'Retry the existing shared email delivery.'
      : pending
        ? 'The first shared approval sends the draft email. Your review is remembered in this browser.'
        : 'Add your own review on this device. The shared decision is already recorded.';
    buttons.forEach(button => { button.disabled = saving.has(alert.id); });
  }

  trigger.addEventListener('click', () => {
    if (!dialog.open) dialog.showModal();
  });
  dialog.querySelector('.kpi-alert-close').addEventListener('click', () => dialog.close());
  approver.addEventListener('keydown', event => {
    if (event.key === 'Enter') event.preventDefault();
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!current) return;
    const { alert, status: shared } = current;
    const decision = event.submitter?.value;
    const existingReview = getReview(alert.id);
    const isRetry = decision === 'retry';
    if (saving.has(alert.id)) return;
    if (isRetry ? shared !== 'retryable' || existingReview !== 'approve'
      : existingReview || !['approve', 'reject'].includes(decision)) return;

    if (shared !== 'pending' && !isRetry) {
      saveReview(alert.id, decision);
      render(current);
      trigger.focus();
      dialog.querySelector('.kpi-alert-close').focus();
      return;
    }

    const body = { id: alert.id, decision };
    if (decision === 'approve') {
      if (!approver.reportValidity()) return;
      body.approver = approver.value.trim();
      if (body.approver.length < 2) {
        status.textContent = 'Enter at least two characters for your name.';
        approver.focus();
        return;
      }
    }

    const version = viewVersion;
    saving.add(alert.id);
    buttons.forEach(button => { button.disabled = true; });
    status.textContent = decision === 'reject' ? 'Saving your review…' : 'Sharing the approved draft…';
    try {
      const result = await request(selectedPeriod, body);
      if (!isRetry) saveReview(alert.id, decision);
      if (version === viewVersion) {
        approver.value = '';
        render(result);
        if (dialog.open) dialog.querySelector('.kpi-alert-close').focus();
      }
    } catch (error) {
      if (version === viewVersion) status.textContent = error.message || 'The review could not be saved.';
    } finally {
      saving.delete(alert.id);
      if (current?.alert.id === alert.id) buttons.forEach(button => { button.disabled = false; });
    }
  });

  async function refreshAlert() {
    const version = ++viewVersion;
    current = undefined;
    approver.value = '';
    form.hidden = true;
    content.hidden = true;
    review.hidden = true;
    refresh.hidden = true;
    checkedAt.parentElement.hidden = true;
    if (!widget.hidden) {
      showTrigger(false);
      status.textContent = 'Loading polling alert…';
    }
    dialog.setAttribute('aria-busy', 'true');
    try {
      const result = await request(selectedPeriod);
      if (version === viewVersion) render(result);
    } catch {
      if (version !== viewVersion) return;
      showTrigger(false);
      status.textContent = 'The polling alert could not load.';
      refresh.hidden = false;
    } finally {
      if (version === viewVersion) dialog.removeAttribute('aria-busy');
    }
  }

  refresh.addEventListener('click', refreshAlert);
  refreshAlert();
  document.addEventListener('dashboard:snapshot', event => {
    if (event.detail === selectedPeriod) return;
    selectedPeriod = event.detail;
    refreshAlert();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) refreshAlert();
  });
})();
