export function sm2Init() {
  return {
    easeFactor: 2.5,
    interval: 0,
    repetitions: 0,
    nextReview: null,
    history: []
  };
}

export function sm2Calculate(state, quality) {
  const q = Math.max(0, Math.min(5, Math.floor(quality)));
  let { easeFactor, interval, repetitions } = state;
  let nextInterval = interval;

  if (q >= 3) {
    if (repetitions === 0) {
      nextInterval = 1;
    } else if (repetitions === 1) {
      nextInterval = 6;
    } else {
      nextInterval = Math.round(interval * easeFactor);
    }
    repetitions += 1;
  } else {
    repetitions = 0;
    nextInterval = 1;
  }

  easeFactor = Math.max(1.3, easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));

  const nextReview = new Date();
  nextReview.setDate(nextReview.getDate() + nextInterval);
  nextReview.setHours(0, 0, 0, 0);

  const newState = {
    easeFactor: Number(easeFactor.toFixed(2)),
    interval: nextInterval,
    repetitions,
    nextReview: nextReview.toISOString().split('T')[0],
    history: [...(state.history || []), { date: new Date().toISOString().split('T')[0], quality: q, interval: nextInterval }].slice(-20)
  };

  return newState;
}

export function sm2GetNextReviewDate(state) {
  if (!state || !state.nextReview) return null;
  return state.nextReview;
}

export function sm2FormatDate(dateStr) {
  if (!dateStr) return '—';
  const [year, month, day] = dateStr.split('-');
  return `${day}/${month}/${year}`;
}

export function sm2IsDue(state) {
  if (!state || !state.nextReview) return true;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const nextReview = new Date(state.nextReview);
  return nextReview <= today;
}

export function sm2GetIntervalLabel(interval) {
  if (interval <= 1) return '1 jour';
  if (interval < 7) return `${interval} jours`;
  if (interval < 30) return `${Math.round(interval / 7)} semaine${interval >= 14 ? 's' : ''}`;
  if (interval < 365) return `${Math.round(interval / 30)} mois`;
  return `${Math.round(interval / 365)} an${interval >= 730 ? 's' : ''}`;
}

export function sm2GetQualityLabel(quality) {
  const labels = [
    'Blackout (0) — Oubli total',
    'Difficile (1) — Réponse incorrecte, mais rappelée',
    'Passable (2) — Réponse correcte avec difficulté',
    'Bien (3) — Réponse correcte avec effort',
    'Facile (4) — Réponse correcte aisément',
    'Perfect (5) — Réponse parfaite, instantanée'
  ];
  return labels[quality] || labels[0];
}