'use strict';

async function loadAssessment() {
  const id = new URLSearchParams(location.search).get('id');
  if (!id) return;
  const status = document.getElementById('assessment-status');
  const error = document.getElementById('assessment-error');
  document.getElementById('assessment-id').value = id.slice(0, 36);
  status.textContent = 'Loading saved assessment…';

  try {
    const response = await fetch('/api/assessment-result?id=' + encodeURIComponent(id), { cache: 'no-store' });
    const result = await response.json();
    if (!response.ok) {
      error.textContent = result.error || 'The assessment could not be loaded.';
      return;
    }
    document.getElementById('result-status').textContent = result.status === 'ready' ? 'Ready' : 'Needs information';
    document.getElementById('result-reason').textContent = result.reason;
    const question = document.getElementById('result-question');
    question.textContent = result.question ?? '';
    question.hidden = !result.question;
    document.getElementById('question-label').hidden = question.hidden;
    document.getElementById('assessment-result').hidden = false;
  } catch {
    error.textContent = 'The assessment could not be loaded. Try again.';
  } finally {
    status.textContent = '';
  }
}

loadAssessment();
