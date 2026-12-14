import { STORAGE_KEYS, DEFAULT_PROGRESS, DEFAULT_SM2, DEFAULT_CHALLENGES, DEFAULT_BADGES, DEFAULT_STREAK, DEFAULT_SETTINGS } from './data.js';

function safeParse(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function safeStringify(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    console.error(`Storage error for ${key}:`, e);
    return false;
  }
}

export function loadProgress() {
  return safeParse(STORAGE_KEYS.PROGRESS, { ...DEFAULT_PROGRESS });
}

export function saveProgress(data) {
  return safeStringify(STORAGE_KEYS.PROGRESS, data);
}

export function loadSM2() {
  return safeParse(STORAGE_KEYS.SM2_DATA, { ...DEFAULT_SM2 });
}

export function saveSM2(data) {
  return safeStringify(STORAGE_KEYS.SM2_DATA, data);
}

export function loadChallenges() {
  return safeParse(STORAGE_KEYS.CHALLENGES, { ...DEFAULT_CHALLENGES });
}

export function saveChallenges(data) {
  return safeStringify(STORAGE_KEYS.CHALLENGES, data);
}

export function loadBadges() {
  return safeParse(STORAGE_KEYS.BADGES, { ...DEFAULT_BADGES });
}

export function saveBadges(data) {
  return safeStringify(STORAGE_KEYS.BADGES, data);
}

export function loadStreak() {
  return safeParse(STORAGE_KEYS.STREAK, { ...DEFAULT_STREAK });
}

export function saveStreak(data) {
  return safeStringify(STORAGE_KEYS.STREAK, data);
}

export function loadSettings() {
  return safeParse(STORAGE_KEYS.SETTINGS, { ...DEFAULT_SETTINGS });
}

export function saveSettings(data) {
  return safeStringify(STORAGE_KEYS.SETTINGS, data);
}

export function loadAll() {
  return {
    progress: loadProgress(),
    sm2: loadSM2(),
    challenges: loadChallenges(),
    badges: loadBadges(),
    streak: loadStreak(),
    settings: loadSettings()
  };
}

export function saveAll(data) {
  const results = [];
  if (data.progress) results.push(saveProgress(data.progress));
  if (data.sm2) results.push(saveSM2(data.sm2));
  if (data.challenges) results.push(saveChallenges(data.challenges));
  if (data.badges) results.push(saveBadges(data.badges));
  if (data.streak) results.push(saveStreak(data.streak));
  if (data.settings) results.push(saveSettings(data.settings));
  return results.every(r => r);
}

export function exportData() {
  const data = loadAll();
  data.exportDate = new Date().toISOString();
  data.version = '1.0';
  return JSON.stringify(data, null, 2);
}

export function importData(jsonString) {
  try {
    const data = JSON.parse(jsonString);
    if (!data || typeof data !== 'object') throw new Error('Format invalide');
    
    const requiredKeys = ['progress', 'sm2', 'challenges', 'badges', 'streak', 'settings'];
    for (const key of requiredKeys) {
      if (!(key in data)) data[key] = eval(`DEFAULT_${key.toUpperCase()}`);
    }
    
    return saveAll(data);
  } catch (e) {
    console.error('Import error:', e);
    return false;
  }
}

export function clearAllData() {
  try {
    Object.values(STORAGE_KEYS).forEach(key => localStorage.removeItem(key));
    return true;
  } catch {
    return false;
  }
}

export function getVideoCacheKey(videoUrl) {
  return `${STORAGE_KEYS.VIDEO_CACHE}_${btoa(videoUrl).slice(0, 32)}`;
}

export function saveVideoCache(videoUrl, response) {
  const key = getVideoCacheKey(videoUrl);
  return safeStringify(key, {
    url: videoUrl,
    cachedAt: new Date().toISOString(),
    headers: Object.fromEntries(response.headers.entries())
  });
}

export function loadVideoCache(videoUrl) {
  const key = getVideoCacheKey(videoUrl);
  return safeParse(key, null);
}

export function clearVideoCache() {
  try {
    Object.keys(localStorage).forEach(key => {
      if (key.startsWith(STORAGE_KEYS.VIDEO_CACHE)) {
        localStorage.removeItem(key);
      }
    });
    return true;
  } catch {
    return false;
  }
}