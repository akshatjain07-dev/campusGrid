const urlInput = document.getElementById('supabase-url');
const keyInput = document.getElementById('supabase-key');
const tokenInput = document.getElementById('sync-token');
const autoSyncInput = document.getElementById('auto-sync');
const saveBtn = document.getElementById('save-btn');
const scanBtn = document.getElementById('scan-btn');
const syncBtn = document.getElementById('sync-btn');
const attCountEl = document.getElementById('att-count');
const statusBox = document.getElementById('status-box');

function setStatus(message, tone = 'neutral') {
  statusBox.textContent = message;
  statusBox.className = 'status mono';
  if (tone === 'ok') statusBox.classList.add('ok');
  if (tone === 'err') statusBox.classList.add('err');
}

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab || null;
}

async function saveConfig() {
  const supabaseUrl = urlInput.value.trim().replace(/\/+$/, '');
  const supabaseAnonKey = keyInput.value.trim();
  const syncToken = tokenInput.value.trim();
  const autoSyncOnLoad = Boolean(autoSyncInput.checked);

  await chrome.storage.local.set({
    supabaseUrl,
    supabaseAnonKey,
    syncToken,
    autoSyncOnLoad,
  });
  setStatus('Settings saved to chrome.storage.local.', 'ok');
}

async function scanActivePage() {
  try {
    const tab = await getActiveTab();
    if (!tab?.id) {
      setStatus('No active browser tab detected.', 'err');
      return;
    }

    const response = await chrome.tabs.sendMessage(tab.id, { type: 'SCAN_PAGE' });
    if (!response?.ok) {
      attCountEl.textContent = '0';
      setStatus(response?.error || 'No mION attendance cards found on this tab.', 'err');
      return;
    }

    attCountEl.textContent = String(response.attendanceCount ?? 0);
    setStatus(`Detected ${response.attendanceCount} mION attendance cards.`, 'ok');
  } catch {
    attCountEl.textContent = '0';
    setStatus('Open a TCS iON (*.tcsion.com) attendance page to scan.', 'neutral');
  }
}

async function syncNow() {
  syncBtn.disabled = true;
  try {
    await saveConfig();
    const { supabaseUrl, supabaseAnonKey, syncToken } = await chrome.storage.local.get([
      'supabaseUrl',
      'supabaseAnonKey',
      'syncToken',
    ]);

    if (!supabaseUrl || !supabaseAnonKey || !syncToken) {
      setStatus('Enter Supabase URL, Anon Key, and Sync Token first.', 'err');
      return;
    }

    const tab = await getActiveTab();
    if (!tab?.id) {
      setStatus('No active tab detected.', 'err');
      return;
    }

    setStatus('Syncing mION attendance cards to CampusGrid...');
    const response = await chrome.tabs.sendMessage(tab.id, { type: 'EXTRACT_AND_SYNC' });

    if (!response?.ok) {
      setStatus(response?.error || 'Sync failed.', 'err');
      return;
    }

    attCountEl.textContent = String(response.attendanceCount ?? 0);
    setStatus(`Synced ${response.attendanceCount} courses to CampusGrid.`, 'ok');
  } catch {
    setStatus('Could not reach mION content script. Reload your TCS iON tab and retry.', 'err');
  } finally {
    syncBtn.disabled = false;
  }
}

async function init() {
  const stored = await chrome.storage.local.get([
    'supabaseUrl',
    'supabaseAnonKey',
    'syncToken',
    'autoSyncOnLoad',
    'lastSync',
  ]);
  if (stored.supabaseUrl) urlInput.value = stored.supabaseUrl;
  if (stored.supabaseAnonKey) keyInput.value = stored.supabaseAnonKey;
  if (stored.syncToken) tokenInput.value = stored.syncToken;
  autoSyncInput.checked = Boolean(stored.autoSyncOnLoad);

  if (stored.lastSync) {
    setStatus(
      `Last sync: ${stored.lastSync.attendanceCount} courses (${stored.lastSync.timeLabel}).`
    );
  }
  await scanActivePage();
}

saveBtn.addEventListener('click', saveConfig);
autoSyncInput.addEventListener('change', saveConfig);
scanBtn.addEventListener('click', scanActivePage);
syncBtn.addEventListener('click', syncNow);

init();
