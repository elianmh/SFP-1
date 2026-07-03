import { t, getLang } from './i18n.js';

const CREDIT_TIERS = [
  { min: 780, key: 'excellent', aprMin: 6.99, aprMax: 9.99, aprMid: 8.0, color: '#16a34a', bg: 'rgba(22, 163, 74, 0.1)', qualifies: true },
  { min: 740, key: 'veryGood', aprMin: 9.99, aprMax: 13.5, aprMid: 11.5, color: '#059669', bg: 'rgba(5, 150, 105, 0.1)', qualifies: true },
  { min: 700, key: 'good', aprMin: 13.5, aprMax: 18.5, aprMid: 15.5, color: '#2563eb', bg: 'rgba(37, 99, 235, 0.1)', qualifies: true },
  { min: 670, key: 'goodFair', aprMin: 18.5, aprMax: 23.0, aprMid: 20.0, color: '#0891b2', bg: 'rgba(8, 145, 178, 0.1)', qualifies: true },
  { min: 640, key: 'fair', aprMin: 23.0, aprMax: 28.5, aprMid: 25.0, color: '#d97706', bg: 'rgba(217, 119, 6, 0.1)', qualifies: true },
  { min: 610, key: 'fairPoor', aprMin: 28.5, aprMax: 33.0, aprMid: 30.0, color: '#ea580c', bg: 'rgba(234, 88, 12, 0.1)', qualifies: true },
  { min: 580, key: 'poor', aprMin: 33.0, aprMax: 35.99, aprMid: 34.5, color: '#dc2626', bg: 'rgba(220, 38, 38, 0.1)', qualifies: true },
  { min: 0, key: 'veryPoor', aprMin: 35.99, aprMax: 35.99, aprMid: 35.99, color: '#7f1d1d', bg: 'rgba(127, 29, 29, 0.1)', qualifies: false },
];

const TIER_RANGES = [
  { min: 780, max: 850, key: 'excellent' },
  { min: 740, max: 779, key: 'veryGood' },
  { min: 700, max: 739, key: 'good' },
  { min: 670, max: 699, key: 'goodFair' },
  { min: 640, max: 669, key: 'fair' },
  { min: 610, max: 639, key: 'fairPoor' },
  { min: 580, max: 609, key: 'poor' },
  { min: 0, max: 579, key: 'veryPoor' },
];

function getCreditTier(score) {
  return CREDIT_TIERS.find((tier) => score >= tier.min) || CREDIT_TIERS[CREDIT_TIERS.length - 1];
}

function formatUSD(value) {
  return new Intl.NumberFormat(getLang() === 'es' ? 'es-US' : 'en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function init() {
  const scoreInput = document.getElementById('fin-credit-score');
  const scoreValueEl = document.getElementById('fin-score-value');
  const tierLabelEl = document.getElementById('fin-tier-label');
  const aprBadgeEl = document.getElementById('fin-apr-badge');
  const aprValueEl = document.getElementById('fin-apr-value');
  const amountInput = document.getElementById('fin-amount');
  const yearsInput = document.getElementById('fin-years');
  const calculateBtn = document.getElementById('fin-calculate-btn');
  const lowScoreWarning = document.getElementById('fin-low-score-warning');
  const resultEl = document.getElementById('fin-result');
  const resultNoteText = document.getElementById('fin-result-note-text');
  const resultMonthly = document.getElementById('fin-result-monthly');
  const resultTotal = document.getElementById('fin-result-total');
  const resultInterest = document.getElementById('fin-result-interest');
  const tierTableEl = document.getElementById('fin-tier-table');

  if (!scoreInput) return;

  function renderTierState() {
    const score = Number(scoreInput.value);
    const tier = getCreditTier(score);
    scoreValueEl.textContent = score;
    tierLabelEl.textContent = t(`financing.tier.${tier.key}`);
    tierLabelEl.style.color = tier.color;
    aprBadgeEl.style.background = tier.bg;
    aprValueEl.style.color = tier.color;
    if (tier.qualifies) {
      aprValueEl.textContent = `${tier.aprMin.toFixed(2)}% – ${tier.aprMax.toFixed(2)}%`;
    } else {
      aprValueEl.textContent = t('financing.calc.mayNotQualify');
    }
    lowScoreWarning.style.display = tier.qualifies ? 'none' : 'flex';
    resultEl.classList.remove('visible');
    return tier;
  }

  function renderTierTable() {
    tierTableEl.innerHTML = TIER_RANGES.map((row) => {
      const tierData = CREDIT_TIERS.find((c) => c.key === row.key);
      const range = row.max >= 850 ? `${row.min} – ${row.max}` : (row.min === 0 ? `< 580` : `${row.min} – ${row.max}`);
      const aprText = tierData.qualifies ? `${tierData.aprMin.toFixed(2)}% – ${tierData.aprMax.toFixed(2)}%` : '—';
      return `
        <div class="fin-tier-row" style="background:${tierData.bg}">
          <span class="fin-tier-range">${range}</span>
          <span class="fin-tier-label">${t(`financing.tier.${row.key === 'veryPoor' ? 'noQualify' : row.key}`)}</span>
          <span class="fin-tier-apr" style="color:${tierData.color}">${aprText}</span>
        </div>
      `;
    }).join('');
  }

  function calculate() {
    const tier = getCreditTier(Number(scoreInput.value));
    if (!tier.qualifies) return;

    const principal = parseFloat(amountInput.value);
    const numPayments = parseFloat(yearsInput.value) * 12;
    const monthlyRate = tier.aprMid / 100 / 12;

    if (isNaN(principal) || isNaN(numPayments) || principal <= 0 || numPayments <= 0) return;

    const monthly = monthlyRate === 0
      ? principal / numPayments
      : (principal * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -numPayments));
    const total = monthly * numPayments;
    const interest = total - principal;

    resultNoteText.textContent = t('financing.calc.estimateNote').replace('{apr}', tier.aprMid.toFixed(2));
    resultMonthly.textContent = formatUSD(monthly);
    resultTotal.textContent = formatUSD(total);
    resultInterest.textContent = formatUSD(interest);
    resultEl.classList.add('visible');
  }

  scoreInput.addEventListener('input', renderTierState);
  amountInput.addEventListener('input', () => resultEl.classList.remove('visible'));
  yearsInput.addEventListener('input', () => resultEl.classList.remove('visible'));
  calculateBtn.addEventListener('click', calculate);

  window.addEventListener('sfp:langchange', () => {
    renderTierState();
    renderTierTable();
  });

  renderTierState();
  renderTierTable();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
