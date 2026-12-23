const browser = globalThis.browser || globalThis.chrome;

let statusTimer = null;

function applySettingsToForm(settings) {
  document.getElementById('minViews').value = settings.minViews;
  document.getElementById('minDuration').value = settings.minDuration;
  document.getElementById('videosPerRow').value = settings.videosPerRow;
  document.getElementById('blockedKeywords').value = settings.blockedKeywords;
  document.getElementById('hideShorts').checked = settings.hideShorts;
  document.getElementById('hideBreakingNews').checked = settings.hideBreakingNews;
  document.getElementById('hideLatestPosts').checked = settings.hideLatestPosts;
  document.getElementById('hideLatestVideos').checked = settings.hideLatestVideos;
  document.getElementById('hidePeopleSearch').checked = settings.hidePeopleSearch;
  document.getElementById('hideExploreTopics').checked = settings.hideExploreTopics;
  document.getElementById('hideAllShelves').checked = settings.hideAllShelves;
}

document.addEventListener('DOMContentLoaded', async () => {
  try {
    const settings = await browser.storage.local.get(DEFAULT_SETTINGS);
    applySettingsToForm(settings);
  } catch (err) {
    console.error('YouTube RotBlock: Failed to load settings:', err);
    applySettingsToForm(DEFAULT_SETTINGS);
    const status = document.getElementById('statusMessage');
    status.textContent = 'Error loading settings!';
    status.className = 'error';
  }
});

document.getElementById('saveSettings').addEventListener('click', async () => {
  const settings = {
    minViews: Math.max(0, parseInt(document.getElementById('minViews').value, 10) || 0),
    minDuration: Math.max(0, parseInt(document.getElementById('minDuration').value, 10) || 0),
    videosPerRow: Math.max(0, parseInt(document.getElementById('videosPerRow').value, 10) || 0),
    blockedKeywords: document.getElementById('blockedKeywords').value.trim(),
    hideShorts: document.getElementById('hideShorts').checked,
    hideBreakingNews: document.getElementById('hideBreakingNews').checked,
    hideLatestPosts: document.getElementById('hideLatestPosts').checked,
    hideLatestVideos: document.getElementById('hideLatestVideos').checked,
    hidePeopleSearch: document.getElementById('hidePeopleSearch').checked,
    hideExploreTopics: document.getElementById('hideExploreTopics').checked,
    hideAllShelves: document.getElementById('hideAllShelves').checked
  };

  const status = document.getElementById('statusMessage');
  clearTimeout(statusTimer);

  try {
    await browser.storage.local.set(settings);
  } catch (err) {
    console.error('YouTube RotBlock: Failed to save settings:', err);
    status.textContent = 'Error saving settings!';
    status.className = 'error';
    return;
  }

  status.textContent = 'Settings saved!';
  status.className = 'success';

  statusTimer = setTimeout(() => {
    status.className = '';
  }, 2000);

  try {
    const tabs = await browser.tabs.query({ url: '*://www.youtube.com/*' });
    for (const tab of tabs) {
      if (tab.id == null) continue;
      try {
        await browser.tabs.sendMessage(tab.id, { type: 'settingsUpdated', settings });
      } catch (err) {
        // Tab might not have content script loaded
      }
    }
  } catch (err) {
    console.error('YouTube RotBlock: Failed to notify tabs:', err);
  }
});
