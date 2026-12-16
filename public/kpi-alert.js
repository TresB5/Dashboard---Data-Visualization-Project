(() => {
  const card = document.querySelector('#kpi-alert');
  const status = card.querySelector('[role="status"]');
  const checkedAt = card.querySelector('[data-alert-checked]');
  const timeFormat = new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'medium',
  });
  const form = card.querySelector('form');
  const approver = form.elements.approver;
  const buttons = [...form.querySelectorAll('button')];
  const [approve, reject] = buttons;
  let current;
  let selectedPeriod = new URL(location.href).searchParams.get('period');
  let viewVersion = 0;
  const statusText = {
    pending: 'Review the draft before approving.',
    rejected: 'Rejected. This alert will not send an email.',
    sending: 'Approval saved. Email delivery is in progress.',
    retryable: 'Your approval was saved. The email sender rejected the first request before sending. Select Approve and retry to send this draft.',
    sent: 'Approval saved and email sent.',
    unconfirmed: 'Approval saved. Email delivery could not be confirmed.',
  };

  async function request(period, body) {
    const url = new URL('/api/kpi-alert', location.origin);
    if (period) url.searchParams.set('period', period);
    const result = await fetch(url, body ? {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    } : { cache: 'no-store' });
    const data = await result.json();
    if (!result.ok) throw Error(data.error);
    return data;
  }

  function render(data) {
    card.hidden = !data.alert;
    if (!data.alert) return;
    current = data;
    const { alert, draft } = data;
    card.querySelector('[data-alert-facts]').textContent = alert.summary;
    card.querySelector('[data-alert-scope]').textContent = alert.scope + '. Rule: ' + alert.rule;
    card.querySelector('[data-alert-action]').textContent = draft.action;
    card.querySelector('[data-alert-subject]').textContent = draft.subject;
    card.querySelector('[data-alert-draft]').textContent = draft.text;
    status.textContent = statusText[data.status];
    checkedAt.dateTime = data.checkedAt;
    checkedAt.textContent = timeFormat.format(new Date(data.checkedAt));
    checkedAt.parentElement.hidden = false;
    const retry = data.status === 'retryable';
    form.hidden = data.status !== 'pending' && !retry;
    approver.hidden = retry;
    approver.required = !retry;
    form.querySelector('label').hidden = retry;
    reject.hidden = retry;
    approve.value = retry ? 'retry' : 'approve';
    approve.textContent = retry ? 'Approve and retry' : 'Approve';
    buttons.forEach(button => { button.disabled = false; });
  }

  approver.addEventListener('keydown', event => {
    if (event.key === 'Enter') event.preventDefault();
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!['pending', 'retryable'].includes(current?.status)) return;
    const version = viewVersion;
    const decision = event.submitter?.value;
    if (!['approve', 'reject', 'retry'].includes(decision)) return;
    if (decision === 'approve' && !approver.reportValidity()) return;
    buttons.forEach(button => { button.disabled = true; });
    status.textContent = decision === 'reject' ? 'Saving rejection…' : 'Sending approved draft…';
    try {
      const body = { id: current.alert.id, decision };
      if (decision === 'approve') body.approver = approver.value.trim();
      const result = await request(selectedPeriod, body);
      if (version === viewVersion) render(result);
    } catch (error) {
      if (version !== viewVersion) return;
      status.textContent = error.message || 'The decision could not be saved.';
      buttons.forEach(button => { button.disabled = false; });
    }
  });

  async function refreshAlert() {
    const version = ++viewVersion;
    current = undefined;
    form.hidden = true;
    card.hidden = true;
    card.setAttribute('aria-busy', 'true');
    try {
      const result = await request(selectedPeriod);
      if (version === viewVersion) render(result);
    } catch {
      if (version !== viewVersion) return;
      card.hidden = false;
      status.textContent = 'The dashboard could not load the KPI alert. Reload to try again.';
    } finally {
      if (version === viewVersion) card.removeAttribute('aria-busy');
    }
  }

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