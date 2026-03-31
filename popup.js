const statusEl = document.getElementById('status');
const analyzeButton = document.getElementById('analyze');
const viewAllButton = document.getElementById('viewAll');
const unviewAllButton = document.getElementById('unviewAll');
const nextUnviewedButton = document.getElementById('nextUnviewed');
const nextCommentedButton = document.getElementById('nextCommented');
const summaryFilesEl = document.getElementById('summaryFiles');
const summaryUnviewedEl = document.getElementById('summaryUnviewed');
const summaryCommentedEl = document.getElementById('summaryCommented');

function setStatus(message, tone = 'default') {
  statusEl.textContent = message;
  statusEl.dataset.tone = tone;
}

function updateSummary(result) {
  const hasSummary = Boolean(result?.isPullRequestFilesPage);

  summaryFilesEl.textContent = hasSummary ? String(result.fileCount ?? 0) : '—';
  summaryUnviewedEl.textContent = hasSummary ? String(result.unviewedFiles ?? 0) : '—';
  summaryCommentedEl.textContent = hasSummary ? String(result.filesWithComments ?? 0) : '—';

  nextUnviewedButton.disabled = !hasSummary || !(result.unviewedFiles > 0);
  nextCommentedButton.disabled = !hasSummary || !(result.filesWithComments > 0);
}

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (!tab?.id) {
    throw new Error('No active tab was found.');
  }

  return tab;
}

function sendTabMessage(tabId, message) {
  return chrome.tabs.sendMessage(tabId, message);
}

async function analyzeCurrentPage() {
  try {
    setStatus('Checking page…');
    const tab = await getActiveTab();
    const result = await sendTabMessage(tab.id, { type: 'github-pr-helper:analyze' });

    updateSummary(result);

    if (!result?.isPullRequestFilesPage) {
      setStatus(result?.message || 'Unsupported page.', 'error');
      return;
    }

    setStatus(result.message, 'success');
  } catch (error) {
    updateSummary(null);
    setStatus(`Could not inspect this tab. Reload the GitHub page and try again.\n\n${error.message}`, 'error');
  }
}

async function updateViewedState(targetChecked) {
  const verb = targetChecked ? 'Marking files as viewed…' : 'Resetting viewed files…';

  try {
    setStatus(verb);
    const tab = await getActiveTab();
    const result = await sendTabMessage(tab.id, {
      type: 'github-pr-helper:set-viewed-state',
      targetChecked
    });

    if (!result?.ok) {
      setStatus(result?.message || 'Action failed.', 'error');
      return;
    }

    setStatus(result.message, 'success');
    await analyzeCurrentPage();
  } catch (error) {
    setStatus(`Action failed. Reload the GitHub page and try again.\n\n${error.message}`, 'error');
  }
}

async function navigate(mode) {
  const labels = {
    'next-unviewed': 'Jumping to next unviewed file…',
    'next-commented': 'Jumping to next commented file…'
  };

  try {
    setStatus(labels[mode] || 'Navigating…');
    const tab = await getActiveTab();
    const result = await sendTabMessage(tab.id, {
      type: 'github-pr-helper:navigate',
      mode
    });

    if (!result?.ok) {
      setStatus(result?.message || 'Navigation failed.', 'error');
      return;
    }

    setStatus(result.message, 'success');
    await analyzeCurrentPage();
  } catch (error) {
    setStatus(`Navigation failed. Reload the GitHub page and try again.\n\n${error.message}`, 'error');
  }
}

analyzeButton.addEventListener('click', () => {
  analyzeCurrentPage();
});

viewAllButton.addEventListener('click', () => {
  updateViewedState(true);
});

unviewAllButton.addEventListener('click', () => {
  updateViewedState(false);
});

nextUnviewedButton.addEventListener('click', () => {
  navigate('next-unviewed');
});

nextCommentedButton.addEventListener('click', () => {
  navigate('next-commented');
});

updateSummary(null);
analyzeCurrentPage();
