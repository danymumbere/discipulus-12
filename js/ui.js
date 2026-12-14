export function createElement(html, parent = null) {
  const template = document.createElement('template');
  template.innerHTML = html.trim();
  const element = template.content.firstElementChild;
  if (parent) parent.appendChild(element);
  return element;
}

export function showSection(sectionId) {
  document.querySelectorAll('section[data-feature]').forEach(sec => {
    sec.hidden = sec.id !== sectionId;
  });
  
  document.querySelectorAll('nav button[data-feature]').forEach(btn => {
    btn.setAttribute('aria-selected', btn.dataset.feature === sectionId.replace('section-', ''));
  });
  
  const activeSection = document.getElementById(sectionId);
  if (activeSection) {
    activeSection.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

export function updateProgressRing(percent) {
  const ring = document.getElementById('progress-ring-overall');
  if (!ring) return;
  
  const circle = ring.querySelector('.progress-circle');
  const text = ring.querySelector('.progress-text');
  const radius = 45;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percent / 100) * circumference;
  
  if (circle) {
    circle.style.strokeDashoffset = offset;
  }
  if (text) {
    text.textContent = `${Math.round(percent)}%`;
  }
  ring.setAttribute('aria-valuenow', Math.round(percent));
}

export function updateStat(elementId, value) {
  const el = document.getElementById(elementId);
  if (el) el.textContent = value;
}

export function renderWeekCard(week, isActive, isCompleted, isLocked) {
  const lockIcon = `<svg class="lock-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`;
  const checkIcon = `<svg class="check-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`;
  
  let statusHtml = '';
  if (isCompleted) statusHtml = `<span class="week-status completed" aria-label="Terminée">${checkIcon}</span>`;
  else if (isLocked) statusHtml = `<span class="week-status locked" aria-label="Verrouillée">${lockIcon}</span>`;
  else if (isActive) statusHtml = `<span class="week-status active" aria-label="En cours">▶</span>`;
  
  return `
    <article class="week-card ${isCompleted ? 'completed' : ''} ${isActive ? 'active' : ''} ${isLocked ? 'locked' : ''}" data-week="${week.id}" ${isLocked ? 'aria-disabled="true"' : ''}>
      ${statusHtml}
      <h3>Semaine ${week.id}</h3>
      <p>${week.title}</p>
      <span class="week-theme">${week.theme}</span>
    </article>
  `;
}

export function renderVideoPlayer(video, cached) {
  const cachedBadge = cached 
    ? `<span class="cached-badge" aria-label="Disponible hors ligne">✓ Hors ligne</span>` 
    : `<span class="cached-badge online-only" aria-label="En ligne seulement">☁ En ligne</span>`;
  
  return `
    <div class="video-wrapper">
      <video 
        id="week-video" 
        controls 
        preload="metadata" 
        poster="${video.poster}"
        aria-label="Vidéo de la semaine : ${video.size}"
      >
        <source src="${video.src}" type="video/mp4">
        Votre navigateur ne supporte pas la lecture vidéo.
        <a href="${video.downloadUrl}" download>Télécharger la vidéo</a>
      </video>
      <div class="video-controls">
        ${cachedBadge}
        <button 
          id="btn-download-video" 
          class="btn btn-secondary" 
          data-video-url="${video.src}"
          data-video-size="${video.size}"
          ${cached ? 'disabled' : ''}
          aria-label="${cached ? 'Déjà téléchargée' : `Télécharger la vidéo (${video.size})`}"
        >
          ${cached ? '✓ Téléchargée' : `⬇ Télécharger (${video.size})`}
        </button>
      </div>
    </div>
  `;
}

export function renderVerseSM2(verse, sm2State, isRevealed) {
  const nextReview = sm2State ? sm2State.nextReview : null;
  const due = sm2State ? (new Date(nextReview) <= new Date()) : false;
  
  return `
    <div class="verse-card" data-verse-ref="${verse.ref}">
      <blockquote id="verse-text-sm2" class="verse-text ${isRevealed ? 'revealed' : ''}" aria-live="polite">
        ${isRevealed ? `<p>${verse.text}</p><cite>— ${verse.ref}</cite>` : '<p class="verse-hidden">Appuyez sur « Révéler » pour voir le verset</p>'}
      </blockquote>
      <div class="verse-actions">
        <button 
          id="btn-reveal-answer" 
          class="btn btn-primary" 
          aria-pressed="${isRevealed}"
          aria-label="${isRevealed ? 'Masquer le verset' : 'Révéler le verset'}"
        >
          ${isRevealed ? 'Masquer' : 'Révéler'}
        </button>
      </div>
      ${nextReview ? `
        <div class="verse-meta">
          <time id="next-review-date" datetime="${nextReview}">Prochaine révision : ${formatDateFR(nextReview)}</time>
          ${due ? '<span class="due-badge" aria-label="Révision due">⟳ À réviser aujourd\'hui</span>' : ''}
        </div>
      ` : ''}
      <div id="sm2-rating-group" class="sm2-rating" role="group" aria-label="Noter votre rappel" ${isRevealed ? '' : 'hidden'}>
        <span class="rating-label">Comment était votre rappel ?</span>
        <div class="rating-buttons">
          ${[0,1,2,3,4,5].map(q => `
            <button 
              class="rating-btn ${q >= 3 ? 'success' : 'fail'}" 
              data-quality="${q}" 
              aria-label="${getQualityLabel(q)}"
              title="${getQualityLabel(q)}"
            >${q}</button>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}

export function renderChallenges(challenges, completedDays, weekId) {
  const today = new Date().getDay();
  const todayIndex = today === 0 ? 6 : today - 1;
  
  return `
    <ul id="challenge-list-today" class="challenge-list" role="list" aria-label="Défis de la semaine">
      ${challenges.map((challenge, index) => {
        const isDone = completedDays.includes(index);
        const isToday = index === todayIndex;
        return `
          <li class="challenge-item ${isDone ? 'done' : ''} ${isToday ? 'today' : ''}" data-day="${index}">
            <label class="challenge-label">
              <input 
                type="checkbox" 
                ${isDone ? 'checked' : ''} 
                data-day="${index}"
                data-week="${weekId}"
                aria-label="${isDone ? 'Défi accompli' : 'Marquer comme fait'}"
              >
              <span class="challenge-check" aria-hidden="true"></span>
              <span class="challenge-text">${challenge}</span>
              ${isToday ? '<span class="today-badge" aria-label="Aujourd\'hui">Aujourd\'hui</span>' : ''}
            </label>
          </li>
        `;
      }).join('')}
    </ul>
  `;
}

export function renderStreak(count) {
  return `
    <div id="streak-counter" class="streak-counter" aria-live="polite">
      <span class="streak-flame" aria-hidden="true">🔥</span>
      <span class="streak-number">${count}</span>
      <span class="streak-label">${count === 1 ? 'jour' : 'jours'}</span>
    </div>
  `;
}

export function renderBadgeGrid(badges, earnedBadges, onBadgeClick) {
  return `
    <ul id="badge-grid" class="badge-grid" role="list" aria-label="Collection de badges">
      ${badges.map((badge, index) => {
        const isEarned = earnedBadges[badge.id];
        const earnedDate = isEarned ? earnedBadges[badge.id].date : null;
        return `
          <li class="badge-item ${isEarned ? 'earned' : 'locked'}" data-badge-id="${badge.id}" tabindex="0" role="button" aria-label="${isEarned ? `Badge gagné : ${badge.name}` : `Badge verrouillé : ${badge.name}`}" aria-pressed="${isEarned}">
            <div class="badge-visual">
              ${isEarned ? badge.svg : `<svg class="lock-badge" viewBox="0 0 100 100" aria-hidden="true"><rect x="25" y="30" width="50" height="55" rx="5" fill="none" stroke="currentColor" stroke-width="4"/><path d="M50 30 V50 M35 50 L50 65 L65 35" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`}
            </div>
            <span class="badge-name">${badge.name}</span>
            ${isEarned && earnedDate ? `<time class="badge-date" datetime="${earnedDate}">${formatDateFR(earnedDate)}</time>` : ''}
          </li>
        `;
      }).join('')}
    </ul>
  `;
}

export function renderBadgeModal(badge, earnedDate) {
  return `
    <dialog id="badge-modal" class="badge-modal" aria-modal="true" aria-labelledby="badge-modal-title">
      <div class="modal-content">
        <button class="modal-close" aria-label="Fermer">×</button>
        <div class="badge-detail">
          ${badge.svg}
          <h3 id="badge-modal-title">${badge.name}</h3>
          <p class="badge-key-verse">Verset clé : <cite>${badge.keyVerse}</cite></p>
          <time class="badge-earned-date" datetime="${earnedDate}">Gagné le ${formatDateFR(earnedDate)}</time>
        </div>
        <div class="modal-actions">
          <button id="btn-share-badge" class="btn btn-primary">Partager</button>
          <button class="btn btn-secondary modal-close-btn">Fermer</button>
        </div>
      </div>
    </dialog>
  `;
}

export function renderTestimonyModal(badges, streak, favoriteVerse) {
  const finalBadge = badges[11];
  return `
    <dialog id="testimony-modal" class="testimony-modal" aria-modal="true" aria-labelledby="testimony-modal-title" data-feature="share-testimony">
      <div class="modal-content testimony-canvas">
        <button class="modal-close" aria-label="Fermer">×</button>
        <h3 id="testimony-modal-title">Mon témoignage</h3>
        <canvas id="testimony-canvas" width="800" height="1000" aria-label="Carte de témoignage générée"></canvas>
        <div class="testimony-controls">
          <button id="btn-download-testimony" class="btn btn-primary">Télécharger l'image</button>
          <button id="btn-share-testimony-native" class="btn btn-secondary">Partager</button>
          <button class="btn btn-secondary modal-close-btn">Fermer</button>
        </div>
      </div>
    </dialog>
  `;
}

export function drawTestimonyCanvas(canvas, data) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, w, h);
  
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 36px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Mon Parcours Discipulus 12', w/2, 80);
  
  ctx.fillStyle = '#64748b';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(`${data.name || 'Disciple'}`, w/2, 120);
  
  if (data.finalBadge) {
    ctx.fillStyle = '#1e293b';
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillText('Badge final obtenu :', w/2, 180);
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.fillText(data.finalBadge.name, w/2, 220);
  }
  
  ctx.fillStyle = '#334155';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(`Streak de prière : ${data.streak} jour${data.streak > 1 ? 's' : ''}`, w/2, 280);
  
  if (data.favoriteVerse) {
    ctx.fillStyle = '#475569';
    ctx.font = 'italic 18px system-ui, sans-serif';
    const lines = wrapText(ctx, `"${data.favoriteVerse.text}"`, w - 100);
    lines.forEach((line, i) => ctx.fillText(line, w/2, 340 + i * 28));
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(`— ${data.favoriteVerse.ref}`, w/2, 340 + lines.length * 28 + 20);
  }
  
  ctx.fillStyle = '#94a3b8';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText(`Généré le ${new Date().toLocaleDateString('fr-FR')}`, w/2, h - 40);
  ctx.fillText('Discipulus 12 — Parcours de discipleship', w/2, h - 20);
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let currentLine = words[0];
  
  for (let i = 1; i < words.length; i++) {
    const testLine = currentLine + ' ' + words[i];
    if (ctx.measureText(testLine).width > maxWidth) {
      lines.push(currentLine);
      currentLine = words[i];
    } else {
      currentLine = testLine;
    }
  }
  lines.push(currentLine);
  return lines;
}

export function showToast(message, type = 'info') {
  const container = getOrCreateToastContainer();
  const toast = createElement(`
    <div class="toast toast-${type}" role="alert" aria-live="polite">
      <span>${message}</span>
      <button class="toast-close" aria-label="Fermer">×</button>
    </div>
  `, container);
  
  toast.querySelector('.toast-close').addEventListener('click', () => toast.remove());
  setTimeout(() => toast.remove(), 4000);
}

function getOrCreateToastContainer() {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = createElement('<div id="toast-container" aria-live="polite"></div>', document.body);
  }
  return container;
}

export function confirmDialog(message, onConfirm) {
  const dialog = createElement(`
    <dialog class="confirm-dialog" aria-modal="true">
      <div class="dialog-content">
        <p>${message}</p>
        <div class="dialog-actions">
          <button class="btn btn-secondary dialog-cancel">Annuler</button>
          <button class="btn btn-danger dialog-confirm">Confirmer</button>
        </div>
      </div>
    </dialog>
  `, document.body);
  
  dialog.showModal();
  
  dialog.querySelector('.dialog-cancel').addEventListener('click', () => {
    dialog.close();
    dialog.remove();
  });
  
  dialog.querySelector('.dialog-confirm').addEventListener('click', () => {
    onConfirm();
    dialog.close();
    dialog.remove();
  });
  
  dialog.addEventListener('close', () => dialog.remove());
}

function formatDateFR(dateStr) {
  if (!dateStr) return '—';
  const [year, month, day] = dateStr.split('-');
  return `${day}/${month}/${year}`;
}

function getQualityLabel(q) {
  const labels = [
    'Blackout — Oubli total',
    'Difficile — Réponse incorrecte mais rappelée',
    'Passable — Réponse correcte avec difficulté',
    'Bien — Réponse correcte avec effort',
    'Facile — Réponse correcte aisément',
    'Perfect — Réponse parfaite, instantanée'
  ];
  return labels[q] || labels[0];
}

export function trapFocus(element) {
  const focusable = element.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  
  function handleTab(e) {
    if (e.key !== 'Tab') return;
    if (e.shiftKey) {
      if (document.activeElement === first) {
        e.preventDefault();
        last.focus();
      }
    } else {
      if (document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  }
  
  element.addEventListener('keydown', handleTab);
  first?.focus();
  return () => element.removeEventListener('keydown', handleTab);
}

export function announceToScreenReader(message, priority = 'polite') {
  const announcer = document.getElementById('sr-announcer') || createElement(
    `<div id="sr-announcer" aria-live="${priority}" aria-atomic="true" class="sr-only"></div>`, 
    document.body
  );
  announcer.textContent = '';
  setTimeout(() => announcer.textContent = message, 50);
}