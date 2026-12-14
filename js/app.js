import { WEEKS, STORAGE_KEYS, DEFAULT_PROGRESS, DEFAULT_STREAK } from './data.js';
import { 
  sm2Init, sm2Calculate, sm2GetNextReviewDate, sm2FormatDate, 
  sm2IsDue, sm2GetIntervalLabel, sm2GetQualityLabel 
} from './sm2.js';
import { 
  loadProgress, saveProgress, loadSM2, saveSM2, loadChallenges, saveChallenges,
  loadBadges, saveBadges, loadStreak, saveStreak, loadSettings, saveSettings,
  loadAll, saveAll, exportData, importData, clearAllData
} from './storage.js';
import { 
  registerServiceWorker, setupNetworkListeners, cacheVideo, isVideoCached, 
  getCacheStatus, createOfflineIndicator, updateOfflineIndicator, precacheShell,
  requestPersistentStorage, estimateStorage, formatBytes
} from './offline.js';
import { 
  showSection, updateProgressRing, updateStat, renderWeekCard, renderVideoPlayer,
  renderVerseSM2, renderChallenges, renderStreak, renderBadgeGrid, renderBadgeModal,
  renderTestimonyModal, drawTestimonyCanvas, showToast, confirmDialog, trapFocus,
  announceToScreenReader, createElement
} from './ui.js';

let currentWeekId = 1;
let isRevealed = false;
let currentSM2State = null;
let cleanupFocus = null;

async function init() {
  await registerServiceWorker();
  precacheShell();
  requestPersistentStorage();
  
  setupNetworkListeners(handleNetworkChange);
  updateOfflineIndicator(document.getElementById('offline-status-indicator'), getNetworkStatus());
  
  setupNavigation();
  setupHomeDashboard();
  setupWeekCurriculum();
  setupVerseSM2();
  setupDailyChallenges();
  setupBadgeCollection();
  setupProgressPersistence();
  setupShareTestimony();
  
  loadInitialData();
  applyTheme();
  checkReducedMotion();
  
  announceToScreenReader('Discipulus 12 chargé. Bienvenue dans votre parcours de discipleship.');
}

function getNetworkStatus() {
  return navigator.onLine ? 'online' : 'offline';
}

function handleNetworkChange(status) {
  const indicator = document.getElementById('offline-status-indicator');
  updateOfflineIndicator(indicator, status);
  announceToScreenReader(status === 'online' ? 'Connexion rétablie' : 'Mode hors ligne activé');
}

function setupNavigation() {
  const navButtons = document.querySelectorAll('nav button[data-feature]');
  navButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const feature = btn.dataset.feature;
      const sectionId = `section-${feature}`;
      showSection(sectionId);
      announceToScreenReader(`Section ${btn.textContent} activée`);
      
      if (feature === 'week') refreshWeekView();
      if (feature === 'verse') refreshVerseView();
      if (feature === 'challenge') refreshChallengeView();
      if (feature === 'badges') refreshBadgeView();
      if (feature === 'settings') refreshSettingsView();
    });
  });
  
  document.getElementById('btn-continue-week').addEventListener('click', () => {
    showSection('section-week');
    announceToScreenReader('Semaine active ouverte');
  });
}

function loadInitialData() {
  const progress = loadProgress();
  currentWeekId = progress.currentWeek || 1;
  refreshHomeDashboard();
}

function refreshHomeDashboard() {
  const progress = loadProgress();
  const sm2Data = loadSM2();
  const challenges = loadChallenges();
  const badges = loadBadges();
  const streak = loadStreak();
  
  const completedCount = progress.completedWeeks?.length || 0;
  const overallPercent = Math.round((completedCount / WEEKS.length) * 100);
  
  let versesLearned = 0;
  Object.values(sm2Data).forEach(state => {
    if (state.repetitions >= 3) versesLearned++;
  });
  
  let challengesDone = 0;
  Object.values(challenges).forEach(weekChallenges => {
    challengesDone += weekChallenges.filter(d => d).length;
  });
  
  const badgesEarned = Object.keys(badges).length;
  
  updateProgressRing(overallPercent);
  updateStat('stat-verses-learned', versesLearned);
  updateStat('stat-challenges-done', challengesDone);
  updateStat('stat-badges-earned', badgesEarned);
  
  const continueBtn = document.getElementById('btn-continue-week');
  if (continueBtn) {
    continueBtn.textContent = `Continuer la semaine ${currentWeekId}`;
  }
  
  renderWeekList(progress);
}

function renderWeekList(progress) {
  const container = document.getElementById('week-list-home');
  if (!container) return;
  
  container.innerHTML = WEEKS.map(week => {
    const isCompleted = progress.completedWeeks?.includes(week.id) || false;
    const isActive = week.id === currentWeekId;
    const isLocked = week.id > currentWeekId;
    return renderWeekCard(week, isActive, isCompleted, isLocked);
  }).join('');
  
  container.querySelectorAll('.week-card:not(.locked)').forEach(card => {
    card.addEventListener('click', () => {
      const weekId = parseInt(card.dataset.week, 10);
      if (weekId <= currentWeekId) {
        currentWeekId = weekId;
        showSection('section-week');
        refreshWeekView();
      }
    });
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        card.click();
      }
    });
  });
}

function setupHomeDashboard() {
  refreshHomeDashboard();
}

function setupWeekCurriculum() {
  const markDoneBtn = document.getElementById('btn-mark-week-done');
  if (markDoneBtn) {
    markDoneBtn.addEventListener('click', completeWeek);
  }
  
  const downloadBtn = document.getElementById('btn-download-video');
  if (downloadBtn) {
    downloadBtn.addEventListener('click', handleVideoDownload);
  }
}

async function refreshWeekView() {
  const week = WEEKS.find(w => w.id === currentWeekId);
  if (!week) return;
  
  const progress = loadProgress();
  const isCompleted = progress.completedWeeks?.includes(currentWeekId) || false;
  const isLocked = currentWeekId > progress.currentWeek;
  
  document.getElementById('week-title').textContent = `Semaine ${week.id} : ${week.title}`;
  
  const videoCached = await isVideoCached(week.video.src);
  document.getElementById('video-container').innerHTML = renderVideoPlayer(week.video, videoCached);
  
  const downloadBtn = document.getElementById('btn-download-video');
  if (downloadBtn) {
    downloadBtn.addEventListener('click', handleVideoDownload);
  }
  
  document.getElementById('verse-display-week').innerHTML = `
    <p>${week.verse.text}</p>
    <cite>— ${week.verse.ref}</cite>
  `;
  
  const challenges = loadChallenges();
  const weekChallenges = challenges[currentWeekId] || [];
  const today = new Date().getDay();
  const todayIndex = today === 0 ? 6 : today - 1;
  document.getElementById('challenge-text-week').textContent = week.challenges[todayIndex] || week.challenges[0];
  
  document.getElementById('badge-preview-week').innerHTML = week.badge.svg;
  
  const markDoneBtn = document.getElementById('btn-mark-week-done');
  if (markDoneBtn) {
    markDoneBtn.disabled = isCompleted || isLocked;
    markDoneBtn.textContent = isCompleted ? 'Semaine validée' : isLocked ? 'Semaine verrouillée' : 'Valider la semaine';
    markDoneBtn.setAttribute('aria-disabled', isCompleted || isLocked);
  }
  
  if (isCompleted) {
    document.querySelector('#section-week').classList.add('week-completed');
  } else {
    document.querySelector('#section-week').classList.remove('week-completed');
  }
}

async function handleVideoDownload(e) {
  const btn = e.target;
  const videoUrl = btn.dataset.videoUrl;
  const videoSize = btn.dataset.videoSize;
  
  btn.disabled = true;
  btn.textContent = 'Téléchargement...';
  showToast(`Téléchargement de la vidéo (${videoSize})...`, 'info');
  
  const success = await cacheVideo(videoUrl);
  
  if (success) {
    btn.textContent = '✓ Téléchargée';
    btn.disabled = true;
    btn.setAttribute('aria-label', 'Déjà téléchargée');
    showToast('Vidéo disponible hors ligne !', 'success');
    announceToScreenReader('Vidéo téléchargée et disponible hors ligne');
    refreshWeekView();
  } else {
    btn.disabled = false;
    btn.textContent = `⬇ Télécharger (${videoSize})`;
    showToast('Échec du téléchargement. Vérifiez votre connexion.', 'error');
    announceToScreenReader('Échec du téléchargement de la vidéo');
  }
}

function completeWeek() {
  const progress = loadProgress();
  if (!progress.completedWeeks.includes(currentWeekId)) {
    progress.completedWeeks.push(currentWeekId);
  }
  
  if (currentWeekId < WEEKS.length) {
    progress.currentWeek = currentWeekId + 1;
    currentWeekId = progress.currentWeek;
  }
  
  progress.lastActiveDate = new Date().toISOString().split('T')[0];
  saveProgress(progress);
  
  awardBadge(currentWeekId);
  updateStreak(true);
  
  showToast(`Semaine ${currentWeekId - 1} validée ! Badge obtenu.`, 'success');
  announceToScreenReader(`Semaine ${currentWeekId - 1} validée. Badge obtenu. Semaine ${currentWeekId} débloquée.`);
  
  refreshWeekView();
  refreshHomeDashboard();
  refreshBadgeView();
}

function awardBadge(weekId) {
  const week = WEEKS.find(w => w.id === weekId);
  if (!week) return;
  
  const badges = loadBadges();
  if (!badges[week.badge.id]) {
    badges[week.badge.id] = {
      id: week.badge.id,
      name: week.badge.name,
      date: new Date().toISOString().split('T')[0],
      keyVerse: week.badge.keyVerse
    };
    saveBadges(badges);
  }
}

function setupVerseSM2() {
  const revealBtn = document.getElementById('btn-reveal-answer');
  if (revealBtn) {
    revealBtn.addEventListener('click', toggleVerseReveal);
  }
  
  const ratingGroup = document.getElementById('sm2-rating-group');
  if (ratingGroup) {
    ratingGroup.addEventListener('click', handleSM2Rating);
  }
}

function refreshVerseView() {
  const week = WEEKS.find(w => w.id === currentWeekId);
  if (!week) return;
  
  const sm2Data = loadSM2();
  const verseKey = `week-${currentWeekId}`;
  currentSM2State = sm2Data[verseKey] || sm2Init();
  isRevealed = false;
  
  const verseContainer = document.querySelector('#section-verse .verse-card') || document.getElementById('section-verse');
  verseContainer.innerHTML = renderVerseSM2(week.verse, currentSM2State, isRevealed);
  
  const revealBtn = document.getElementById('btn-reveal-answer');
  if (revealBtn) {
    revealBtn.addEventListener('click', toggleVerseReveal);
  }
  
  const ratingGroup = document.getElementById('sm2-rating-group');
  if (ratingGroup) {
    ratingGroup.addEventListener('click', handleSM2Rating);
  }
}

function toggleVerseReveal() {
  isRevealed = !isRevealed;
  const week = WEEKS.find(w => w.id === currentWeekId);
  if (!week) return;
  
  const verseText = document.getElementById('verse-text-sm2');
  const revealBtn = document.getElementById('btn-reveal-answer');
  const ratingGroup = document.getElementById('sm2-rating-group');
  
  if (verseText) {
    verseText.classList.toggle('revealed', isRevealed);
    verseText.innerHTML = isRevealed 
      ? `<p>${week.verse.text}</p><cite>— ${week.verse.ref}</cite>`
      : '<p class="verse-hidden">Appuyez sur « Révéler » pour voir le verset</p>';
  }
  
  if (revealBtn) {
    revealBtn.textContent = isRevealed ? 'Masquer' : 'Révéler';
    revealBtn.setAttribute('aria-pressed', isRevealed);
    revealBtn.setAttribute('aria-label', isRevealed ? 'Masquer le verset' : 'Révéler le verset');
  }
  
  if (ratingGroup) {
    ratingGroup.hidden = !isRevealed;
  }
  
  announceToScreenReader(isRevealed ? 'Verset révélé' : 'Verset masqué');
}

function handleSM2Rating(e) {
  const btn = e.target.closest('.rating-btn');
  if (!btn) return;
  
  const quality = parseInt(btn.dataset.quality, 10);
  const verseKey = `week-${currentWeekId}`;
  
  const sm2Data = loadSM2();
  currentSM2State = sm2Calculate(currentSM2State, quality);
  sm2Data[verseKey] = currentSM2State;
  saveSM2(sm2Data);
  
  const week = WEEKS.find(w => w.id === currentWeekId);
  const verseContainer = document.querySelector('#section-verse .verse-card') || document.getElementById('section-verse');
  verseContainer.innerHTML = renderVerseSM2(week.verse, currentSM2State, true);
  
  const revealBtn = document.getElementById('btn-reveal-answer');
  if (revealBtn) revealBtn.addEventListener('click', toggleVerseReveal);
  
  const ratingGroup = document.getElementById('sm2-rating-group');
  if (ratingGroup) ratingGroup.addEventListener('click', handleSM2Rating);
  
  const nextReview = document.getElementById('next-review-date');
  if (nextReview) {
    nextReview.textContent = `Prochaine révision : ${sm2FormatDate(currentSM2State.nextReview)}`;
    nextReview.dateTime = currentSM2State.nextReview;
  }
  
  const intervalLabel = sm2GetIntervalLabel(currentSM2State.interval);
  const qualityLabel = sm2GetQualityLabel(quality);
  showToast(`Noté : ${qualityLabel}. Prochaine révision dans ${intervalLabel}.`, 'success');
  announceToScreenReader(`Note enregistrée : ${qualityLabel}. Prochaine révision dans ${intervalLabel}.`);
  
  refreshHomeDashboard();
}

function setupDailyChallenges() {
  const challengeList = document.getElementById('challenge-list-today');
  if (challengeList) {
    challengeList.addEventListener('change', handleChallengeToggle);
  }
}

function refreshChallengeView() {
  const week = WEEKS.find(w => w.id === currentWeekId);
  if (!week) return;
  
  const challenges = loadChallenges();
  const weekChallenges = challenges[currentWeekId] || new Array(7).fill(false);
  const streak = loadStreak();
  
  const listContainer = document.getElementById('challenge-list-today');
  if (listContainer) {
    listContainer.innerHTML = renderChallenges(week.challenges, 
      weekChallenges.map((done, i) => done ? i : -1).filter(i => i >= 0), 
      currentWeekId);
  }
  
  const streakContainer = document.getElementById('streak-counter');
  if (streakContainer) {
    streakContainer.outerHTML = renderStreak(streak.count);
  }
  
  const newList = document.getElementById('challenge-list-today');
  if (newList) {
    newList.addEventListener('change', handleChallengeToggle);
  }
}

function handleChallengeToggle(e) {
  const checkbox = e.target;
  if (checkbox.type !== 'checkbox') return;
  
  const day = parseInt(checkbox.dataset.day, 10);
  const weekId = parseInt(checkbox.dataset.week, 10);
  
  const challenges = loadChallenges();
  if (!challenges[weekId]) challenges[weekId] = new Array(7).fill(false);
  challenges[weekId][day] = checkbox.checked;
  saveChallenges(challenges);
  
  if (checkbox.checked) {
    updateStreak(true);
    showToast('Défi accompli !', 'success');
    announceToScreenReader('Défi marqué comme accompli');
  } else {
    showToast('Défi décoché', 'info');
    announceToScreenReader('Défi décoché');
  }
  
  refreshChallengeView();
  refreshHomeDashboard();
}

function updateStreak(completedToday) {
  const streak = loadStreak();
  const today = new Date().toISOString().split('T')[0];
  const lastDate = streak.lastCompletedDate;
  
  if (completedToday) {
    if (!lastDate) {
      streak.count = 1;
    } else {
      const last = new Date(lastDate);
      const now = new Date(today);
      const diffDays = Math.floor((now - last) / (1000 * 60 * 60 * 24));
      
      if (diffDays === 1) {
        streak.count += 1;
        streak.missedDays = 0;
      } else if (diffDays === 2 && streak.missedDays === 0) {
        streak.count += 1;
        streak.missedDays = 1;
      } else if (diffDays > 2 || (diffDays === 2 && streak.missedDays > 0)) {
        streak.count = 1;
        streak.missedDays = 0;
      }
    }
    streak.lastCompletedDate = today;
  } else {
    if (lastDate) {
      const last = new Date(lastDate);
      const now = new Date(today);
      const diffDays = Math.floor((now - last) / (1000 * 60 * 60 * 24));
      
      if (diffDays > 1) {
        streak.count = 0;
        streak.missedDays = 0;
      }
    }
  }
  
  saveStreak(streak);
}

function setupBadgeCollection() {
  const badgeGrid = document.getElementById('badge-grid');
  if (badgeGrid) {
    badgeGrid.addEventListener('click', handleBadgeClick);
    badgeGrid.addEventListener('keydown', handleBadgeKeydown);
  }
  
  const shareBtn = document.getElementById('btn-share-testimony');
  if (shareBtn) {
    shareBtn.addEventListener('click', openTestimonyModal);
  }
}

function refreshBadgeView() {
  const badges = loadBadges();
  const earnedBadges = {};
  Object.values(badges).forEach(b => { earnedBadges[b.id] = b; });
  
  const grid = document.getElementById('badge-grid');
  if (grid) {
    grid.innerHTML = renderBadgeGrid(WEEKS.map(w => w.badge), earnedBadges);
  }
}

function handleBadgeClick(e) {
  const item = e.target.closest('.badge-item');
  if (!item) return;
  
  const badgeId = item.dataset.badgeId;
  const badges = loadBadges();
  const badgeData = badges[badgeId];
  
  if (badgeData) {
    const badge = WEEKS.find(w => w.badge.id === badgeId)?.badge;
    if (badge) {
      openBadgeModal(badge, badgeData.date);
    }
  }
}

function handleBadgeKeydown(e) {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    const item = e.target.closest('.badge-item');
    if (item) item.click();
  }
}

function openBadgeModal(badge, earnedDate) {
  const existing = document.getElementById('badge-modal');
  if (existing) existing.remove();
  
  const modalHtml = renderBadgeModal(badge, earnedDate);
  const modal = createElement(modalHtml, document.body);
  
  const closeBtn = modal.querySelector('.modal-close');
  const closeBtn2 = modal.querySelector('.modal-close-btn');
  const shareBtn = modal.querySelector('#btn-share-badge');
  
  const cleanup = trapFocus(modal);
  
  closeBtn?.addEventListener('click', () => { modal.close(); cleanup(); modal.remove(); });
  closeBtn2?.addEventListener('click', () => { modal.close(); cleanup(); modal.remove(); });
  shareBtn?.addEventListener('click', () => shareBadge(badge, earnedDate));
  
  modal.addEventListener('close', () => { cleanup(); modal.remove(); });
  modal.showModal();
}

async function shareBadge(badge, earnedDate) {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 400;
    canvas.height = 400;
    const ctx = canvas.getContext('2d');
    
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 400, 400);
    
    const svgImg = new Image();
    svgImg.src = 'data:image/svg+xml;base64,' + btoa(badge.svg);
    await new Promise(resolve => { svgImg.onload = resolve; });
    ctx.drawImage(svgImg, 100, 80, 200, 200);
    
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(badge.name, 200, 310);
    
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.fillText(`Verset : ${badge.keyVerse}`, 200, 340);
    ctx.fillText(`Obtenu le ${formatDateFR(earnedDate)}`, 200, 370);
    
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    const file = new File([blob], `badge-${badge.id}.png`, { type: 'image/png' });
    
    if (navigator.share && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: `Badge ${badge.name} - Discipulus 12` });
    } else {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `badge-${badge.id}.png`;
      a.click();
      URL.revokeObjectURL(url);
    }
    
    showToast('Badge partagé !', 'success');
  } catch (err) {
    console.error('Share error:', err);
    showToast('Erreur lors du partage', 'error');
  }
}

function setupProgressPersistence() {
  const exportBtn = document.getElementById('btn-export-data');
  const importInput = document.getElementById('btn-import-data');
  const clearBtn = document.getElementById('btn-clear-data');
  
  exportBtn?.addEventListener('click', handleExport);
  importInput?.addEventListener('change', handleImport);
  clearBtn?.addEventListener('click', handleClear);
  
  refreshSettingsView();
}

function refreshSettingsView() {
  const settings = loadSettings();
  const estimate = estimateStorage();
  
  estimate.then(info => {
    const storageInfo = document.getElementById('storage-info');
    if (storageInfo) {
      storageInfo.textContent = `Stockage utilisé : ${formatBytes(info.usage)} / ${formatBytes(info.quota)}`;
    }
  });
}

function handleExport() {
  const json = exportData();
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `discipulus12-backup-${new Date().toISOString().split('T')[0]}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Données exportées !', 'success');
  announceToScreenReader('Sauvegarde exportée');
}

function handleImport(e) {
  const file = e.target.files[0];
  if (!file) return;
  
  const reader = new FileReader();
  reader.onload = (event) => {
    const success = importData(event.target.result);
    if (success) {
      showToast('Données importées avec succès !', 'success');
      announceToScreenReader('Données importées');
      loadInitialData();
      refreshHomeDashboard();
      refreshWeekView();
      refreshVerseView();
      refreshChallengeView();
      refreshBadgeView();
      refreshSettingsView();
    } else {
      showToast('Échec de l\'importation. Fichier invalide.', 'error');
      announceToScreenReader('Échec de l\'importation');
    }
    e.target.value = '';
  };
  reader.readAsText(file);
}

function handleClear() {
  confirmDialog('Êtes-vous sûr de vouloir tout réinitialiser ? Cette action est irréversible.', () => {
    const success = clearAllData();
    if (success) {
      showToast('Toutes les données ont été effacées.', 'success');
      announceToScreenReader('Toutes les données effacées');
      loadInitialData();
      refreshHomeDashboard();
      refreshWeekView();
      refreshVerseView();
      refreshChallengeView();
      refreshBadgeView();
      refreshSettingsView();
    } else {
      showToast('Erreur lors de la réinitialisation.', 'error');
    }
  });
}

function setupShareTestimony() {
  // Handled in badge collection setup
}

function openTestimonyModal() {
  const badges = loadBadges();
  const streak = loadStreak();
  const sm2Data = loadSM2();
  
  let favoriteVerse = null;
  let maxReps = 0;
  Object.entries(sm2Data).forEach(([key, state]) => {
    if (state.repetitions > maxReps) {
      maxReps = state.repetitions;
      const weekId = parseInt(key.replace('week-', ''), 10);
      const week = WEEKS.find(w => w.id === weekId);
      if (week) favoriteVerse = week.verse;
    }
  });
  
  const finalBadge = WEEKS[11].badge;
  const hasFinalBadge = badges[finalBadge.id];
  
  const existing = document.getElementById('testimony-modal');
  if (existing) existing.remove();
  
  const modalHtml = renderTestimonyModal(WEEKS.map(w => w.badge), streak.count, favoriteVerse);
  const modal = createElement(modalHtml, document.body);
  
  const canvas = modal.querySelector('#testimony-canvas');
  drawTestimonyCanvas(canvas, {
    name: 'Disciple',
    finalBadge: hasFinalBadge ? finalBadge : null,
    streak: streak.count,
    favoriteVerse
  });
  
  const cleanup = trapFocus(modal);
  
  modal.querySelector('.modal-close')?.addEventListener('click', () => { modal.close(); cleanup(); modal.remove(); });
  modal.querySelector('.modal-close-btn')?.addEventListener('click', () => { modal.close(); cleanup(); modal.remove(); });
  modal.querySelector('#btn-download-testimony')?.addEventListener('click', () => downloadTestimony(canvas));
  modal.querySelector('#btn-share-testimony-native')?.addEventListener('click', () => shareTestimony(canvas));
  
  modal.addEventListener('close', () => { cleanup(); modal.remove(); });
  modal.showModal();
}

function downloadTestimony(canvas) {
  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = `mon-temoignage-discipulus12-${new Date().toISOString().split('T')[0]}.png`;
  a.click();
  showToast('Image téléchargée !', 'success');
}

async function shareTestimony(canvas) {
  try {
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    const file = new File([blob], `mon-temoignage-${Date.now()}.png`, { type: 'image/png' });
    
    if (navigator.share && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Mon témoignage Discipulus 12', text: 'Mon parcours de discipleship de 12 semaines' });
    } else {
      downloadTestimony(canvas);
    }
    showToast('Partagé !', 'success');
  } catch (err) {
    console.error('Share error:', err);
    downloadTestimony(canvas);
  }
}

function applyTheme() {
  const settings = loadSettings();
  const theme = settings.theme || 'auto';
  
  if (theme === 'dark' || (theme === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }
}

function checkReducedMotion() {
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) {
    document.documentElement.classList.add('reduced-motion');
  }
  
  window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (e) => {
    if (e.matches) document.documentElement.classList.add('reduced-motion');
    else document.documentElement.classList.remove('reduced-motion');
  });
}

function formatDateFR(dateStr) {
  if (!dateStr) return '—';
  const [year, month, day] = dateStr.split('-');
  return `${day}/${month}/${year}`;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

export { init, refreshHomeDashboard, refreshWeekView, refreshVerseView, refreshChallengeView, refreshBadgeView, refreshSettingsView };