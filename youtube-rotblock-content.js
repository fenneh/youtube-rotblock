if (typeof require !== 'undefined') require('./youtube-rotblock-config.js');

const browser = globalThis.browser || globalThis.chrome;

let config = { ...DEFAULT_SETTINGS };

function getVideoSelectorByPath(path = window.location.pathname) {
  if (path === '/') {
    return 'ytd-rich-item-renderer';
  } else if (path.startsWith('/results')) {
    return 'ytd-video-renderer';
  } else if (path.startsWith('/feed/subscriptions')) {
    return 'ytd-rich-item-renderer';
  } else if (path.startsWith('/@') || path.startsWith('/channel/')) {
    return 'ytd-rich-item-renderer';
  } else if (path.startsWith('/watch')) {
    return 'ytd-compact-video-renderer, yt-lockup-view-model';
  } else {
    return 'ytd-rich-item-renderer';
  }
}

function findAllVideos() {
  const selector = getVideoSelectorByPath();
  return Array.from(document.querySelectorAll(selector));
}

async function loadSettings() {
  try {
    const settings = await browser.storage.local.get(DEFAULT_SETTINGS);
    config = settings;
    return true;
  } catch (err) {
    console.error('YouTube RotBlock: Failed to load settings:', err);
    return false;
  }
}

function injectStyles() {
  if (document.getElementById('rotblock-styles')) return;
  const style = document.createElement('style');
  style.id = 'rotblock-styles';
  style.textContent = `
    .rotblock-hidden {
      display: none !important;
    }
  `;
  document.head.appendChild(style);
}

function hideElement(el) {
  if (el) {
    el.classList.add('rotblock-hidden');
  }
}

function showElement(el) {
  if (el) {
    el.classList.remove('rotblock-hidden');
  }
}

function parseViewCount(text) {
  if (typeof text !== 'string' || !text) return null;
  const match = text.match(/([\d][\d.,\s]*)\s*(?:([KMB])\b)?/i);
  if (!match) return null;
  const suffix = (match[2] || '').toUpperCase();
  let normalized = match[1].replace(/\s+/g, '');
  if (!suffix) {
    normalized = normalized.replace(/[.,]/g, '');
  } else if (normalized.includes(',') && normalized.includes('.')) {
    if (normalized.lastIndexOf(',') > normalized.lastIndexOf('.')) {
      normalized = normalized.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = normalized.replace(/,/g, '');
    }
  } else if (normalized.includes(',')) {
    if (/^\d{1,3}(?:,\d{3})+$/.test(normalized)) {
      normalized = normalized.replace(/,/g, '');
    } else {
      normalized = normalized.replace(',', '.');
    }
  } else if ((normalized.match(/\./g) || []).length > 1) {
    normalized = normalized.replace(/\./g, '');
  }
  const num = parseFloat(normalized);
  if (Number.isNaN(num)) return null;
  const multiplier = suffix === 'K' ? 1000 : suffix === 'M' ? 1000000 : suffix === 'B' ? 1000000000 : 1;
  return Math.round(num * multiplier);
}

function extractText(field) {
  if (!field) return null;
  if (field.simpleText) return field.simpleText;
  if (Array.isArray(field.runs)) {
    return field.runs.map(run => run?.text || '').join('');
  }
  return null;
}

function getViewCount(item) {
  try {
    const data = item.__data?.data || item.data;
    for (const field of [data?.viewCountText, data?.shortViewCountText]) {
      const count = parseViewCount(extractText(field));
      if (count !== null) return count;
    }
  } catch (e) {}

  if (typeof item.querySelectorAll !== 'function') return null;

  const selectors = [
    '.yt-content-metadata-view-model__metadata-text',
    'span.inline-metadata-item',
    '#metadata-line span',
    '.shortsLockupViewModelHostMetadataSubhead span'
  ];

  for (const selector of selectors) {
    const elements = item.querySelectorAll(selector);
    for (const el of elements) {
      const text = el.textContent;
      if (text && /views|watching/i.test(text)) {
        const count = parseViewCount(text);
        if (count !== null) return count;
      }
    }
  }
  return null;
}

function parseDurationText(text) {
  if (typeof text !== 'string') return null;
  const trimmed = text.trim();
  if (!/^\d+:\d{1,2}(?::\d{1,2})?$/.test(trimmed)) return null;
  const parts = trimmed.split(':').map(Number);
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] * 3600 + parts[1] * 60 + parts[2];
}

function getDuration(item) {
  const selectors = [
    '.yt-badge-shape__text',
    'ytd-thumbnail-overlay-time-status-renderer span'
  ];

  for (const selector of selectors) {
    const elements = typeof item.querySelectorAll === 'function' ? item.querySelectorAll(selector) : [];
    if (elements.length > 0) {
      for (const el of elements) {
        const duration = parseDurationText(el.textContent);
        if (duration !== null) return duration;
      }
    } else {
      const el = item.querySelector(selector);
      const duration = parseDurationText(el?.textContent);
      if (duration !== null) return duration;
    }
  }
  return null;
}

function getVideoTitle(item) {
  const titleEl = item.querySelector('#video-title') ||
                  item.querySelector('a#video-title-link') ||
                  item.querySelector('[title]') ||
                  item.querySelector('h3 a');

  if (titleEl) {
    return (titleEl.textContent?.trim() || titleEl.getAttribute('title')?.trim() || '').toLowerCase();
  }
  return '';
}

function isShort(item) {
  const shortsShelf = item.closest('ytd-rich-shelf-renderer[is-shorts]');
  if (shortsShelf) return true;
  if (item.querySelector('ytd-thumbnail-overlay-time-status-renderer[overlay-style="SHORTS"]')) return true;
  if (item.querySelector('[href*="/shorts/"]')) return true;
  return false;
}

function hasBlockedKeyword(title, blockedKeywords = config.blockedKeywords) {
  if (!title || !blockedKeywords) return false;

  const lowerTitle = title.toLowerCase();
  const keywords = blockedKeywords
    .split('\n')
    .map(k => k.trim().toLowerCase())
    .filter(k => k.length > 0);

  return keywords.some(keyword => lowerTitle.includes(keyword));
}

function processVideo(item, cfg = config) {
  if (cfg.hideShorts && isShort(item)) {
    const shortsShelf = item.closest('ytd-rich-shelf-renderer[is-shorts]');
    if (shortsShelf) {
      hideElement(shortsShelf);
    } else {
      hideElement(item);
    }
    return;
  }

  const title = getVideoTitle(item);
  if (hasBlockedKeyword(title, cfg.blockedKeywords)) {
    hideElement(item);
    return;
  }

  const viewCount = getViewCount(item);
  if (viewCount !== null && viewCount < cfg.minViews) {
    hideElement(item);
    return;
  }

  const duration = getDuration(item);
  if (duration !== null && duration < cfg.minDuration) {
    hideElement(item);
    return;
  }

  showElement(item);
}

function processAllVideos() {
  findAllVideos().forEach(item => processVideo(item));
  hideSections();
  refreshYouTubeGrid();
}

function refreshYouTubeGrid(cfg = config) {
  const videosPerRow = cfg.videosPerRow;

  document.querySelectorAll('ytd-rich-grid-renderer').forEach(grid => {
    if (videosPerRow > 0) {
      grid.style.setProperty('--ytd-rich-grid-items-per-row', videosPerRow);
      grid.style.setProperty('--ytd-rich-grid-posts-per-row', videosPerRow);
      grid.style.setProperty('--ytd-rich-grid-slim-items-per-row', videosPerRow + 1);
      grid.style.setProperty('--ytd-rich-grid-game-cards-per-row', videosPerRow + 1);
      grid.style.setProperty('--ytd-rich-grid-mini-game-cards-per-row', videosPerRow);
    } else {
      grid.style.removeProperty('--ytd-rich-grid-items-per-row');
      grid.style.removeProperty('--ytd-rich-grid-posts-per-row');
      grid.style.removeProperty('--ytd-rich-grid-slim-items-per-row');
      grid.style.removeProperty('--ytd-rich-grid-game-cards-per-row');
      grid.style.removeProperty('--ytd-rich-grid-mini-game-cards-per-row');
    }
  });
}

function getSectionTitle(section) {
  const titleEl = section.querySelector('#title-text') ||
                  section.querySelector('.ytd-rich-shelf-renderer #title') ||
                  section.querySelector('[id="title"]');
  return (titleEl?.textContent || '').toLowerCase().trim();
}

function shouldHideSection(section, cfg = config) {
  const hasVisibleContent = section.offsetHeight > 50;
  if (!hasVisibleContent) return true;

  const isShorts = section.querySelector('[is-shorts]') ||
                   section.querySelector('a[href*="/shorts/"]');
  if (cfg.hideShorts && isShorts) return true;

  if (cfg.hideAllShelves) return true;

  const title = getSectionTitle(section);

  if (cfg.hideBreakingNews && title.includes('breaking news')) return true;
  if (cfg.hideLatestPosts && title.includes('latest posts')) return true;
  if (cfg.hideLatestVideos && title.includes('latest videos from')) return true;
  if (cfg.hidePeopleSearch && title.includes('people also search')) return true;
  if (cfg.hideExploreTopics && title.includes('explore')) return true;

  return false;
}

function hideSections(cfg = config) {
  document.querySelectorAll('ytd-rich-grid-renderer #contents > ytd-rich-section-renderer').forEach(section => {
    if (shouldHideSection(section, cfg)) {
      hideElement(section);
    } else {
      showElement(section);
    }
  });

  document.querySelectorAll('ytd-rich-shelf-renderer').forEach(shelf => {
    const isShorts = shelf.hasAttribute('is-shorts') || shelf.querySelector('a[href*="/shorts/"]');
    if (cfg.hideShorts && isShorts) {
      hideElement(shelf);
    }
  });

  if (cfg.hideExploreTopics) {
    document.querySelectorAll('ytd-chips-shelf-with-video-shelf-renderer').forEach(shelf => {
      const text = shelf.textContent?.toLowerCase() || '';
      if (text.includes('explore')) {
        hideElement(shelf);
      }
    });
  }
}

let domObserver = null;
let debounceTimer = null;

function startObserving() {
  if (domObserver) return;

  domObserver = new MutationObserver(() => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      processAllVideos();
    }, 100);
  });

  domObserver.observe(document.body, { childList: true, subtree: true });
}

async function init() {
  if (location.hostname !== 'www.youtube.com') return;

  injectStyles();
  await loadSettings();
  processAllVideos();
  startObserving();
}

if (typeof window !== 'undefined') {
  browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (location.hostname !== 'www.youtube.com') return;
    if (message?.type === 'settingsUpdated') {
      config = { ...DEFAULT_SETTINGS, ...message.settings };
      document.querySelectorAll('.rotblock-hidden').forEach(el => {
        el.classList.remove('rotblock-hidden');
      });
      processAllVideos();
      sendResponse({ success: true });
      return true;
    }
  });

  window.addEventListener('yt-navigate-finish', () => {
    if (location.hostname !== 'www.youtube.com') return;
    processAllVideos();
  });

  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    init();
  } else {
    document.addEventListener('DOMContentLoaded', init);
  }
}

if (typeof module !== 'undefined') {
  module.exports = { parseViewCount, parseDurationText, hasBlockedKeyword, getVideoSelectorByPath, getSectionTitle, shouldHideSection, isShort, getVideoTitle, getViewCount, getDuration, processVideo, processAllVideos, hideSections, refreshYouTubeGrid, loadSettings, findAllVideos, injectStyles };
}
