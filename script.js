/**
 * EquiSplit - Dinner Bill Splitter
 * Pure Vanilla JavaScript Implementation
 * 
 * Features:
 * - Exact-penny bill distribution ensuring sum of individual shares exactly equals total
 * - Strict validation: Displays clear error message & clears result if bill/people are empty, zero, or negative
 * - LocalStorage persistence: Automatically re-renders result on page reload
 * - Canvas confetti burst animation on calculation & 100% settlement
 * - Animated number rolling counter for share amounts
 * - Live Settle-Up progress bar & payment status tracking
 * - Segmented filtering tabs (All, Pending, Paid)
 * - Round-up to nearest whole dollar feature
 * - Share & QR Code modal with one-tap copy
 * - Web Audio API synthetic feedback sound with toggle
 * - Fluid mobile responsiveness down to 320px with zero horizontal scrollbars
 */

// Storage Keys
const STORAGE_KEYS = {
  ACTIVE_BILL: 'equisplit_active_bill_v1',
  HISTORY: 'equisplit_history_v1',
  THEME: 'equisplit_theme_pref',
  CURRENCY: 'equisplit_currency_pref',
  SOUND: 'equisplit_sound_pref'
};

// Backend API Configuration
const API_BASE_URL = 'https://equisplit-backend-a7gf.onrender.com/api';

// Application State
const state = {
  occasion: '',
  billAmount: 0,
  peopleCount: 4,
  tipPercent: 0,
  customTipAmount: 0,
  currency: '$',
  customNames: [],
  paidStatus: {}, // { [index]: boolean }
  filterTab: 'all', // 'all' | 'pending' | 'paid'
  roundUpActive: false,
  soundEnabled: true,
  lastCalculatedData: null,
  previousShareAmount: 0,
  backendBillId: null
};

// Audio Synthesizer Context (Web Audio API)
let audioCtx = null;

function getAudioContext() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

function playSound(type) {
  if (!state.soundEnabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;

    if (type === 'click') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.05);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.start(now);
      osc.stop(now + 0.05);
    } else if (type === 'success') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, now); // C5
      osc.frequency.setValueAtTime(659.25, now + 0.08); // E5
      osc.frequency.setValueAtTime(783.99, now + 0.16); // G5
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.start(now);
      osc.stop(now + 0.32);
    } else if (type === 'celebrate') {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const noteOsc = ctx.createOscillator();
        const noteGain = ctx.createGain();
        noteOsc.connect(noteGain);
        noteGain.connect(ctx.destination);
        noteOsc.type = 'sine';
        noteOsc.frequency.setValueAtTime(freq, now + idx * 0.07);
        noteGain.gain.setValueAtTime(0.07, now + idx * 0.07);
        noteGain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.25);
        noteOsc.start(now + idx * 0.07);
        noteOsc.stop(now + idx * 0.07 + 0.25);
      });
    }
  } catch {
    // Graceful fallback if Web Audio is restricted
  }
}

// Canvas Confetti Engine
const confetti = {
  canvas: null,
  ctx: null,
  particles: [],
  animId: null,

  init() {
    this.canvas = document.getElementById('confetti-canvas');
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');
    this.resize();
    window.addEventListener('resize', () => this.resize());
  },

  resize() {
    if (!this.canvas) return;
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  },

  burst(count = 45) {
    if (!this.canvas || !this.ctx) return;
    const colors = ['#10b981', '#34d399', '#f59e0b', '#6366f1', '#ec4899', '#38bdf8'];
    const originX = this.canvas.width / 2;
    const originY = this.canvas.height * 0.35;

    for (let i = 0; i < count; i++) {
      const angle = (Math.random() * Math.PI * 2);
      const speed = 4 + Math.random() * 8;
      this.particles.push({
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 3,
        size: 5 + Math.random() * 6,
        color: colors[Math.floor(Math.random() * colors.length)],
        rotation: Math.random() * 360,
        rotationSpeed: (Math.random() - 0.5) * 8,
        gravity: 0.18 + Math.random() * 0.1,
        opacity: 1,
        life: 0.95 + Math.random() * 0.04
      });
    }

    if (!this.animId) {
      this.loop();
    }
  },

  loop() {
    if (!this.ctx || !this.canvas) return;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.rotation += p.rotationSpeed;
      p.opacity *= p.life;

      this.ctx.save();
      this.ctx.translate(p.x, p.y);
      this.ctx.rotate((p.rotation * Math.PI) / 180);
      this.ctx.globalAlpha = Math.max(0, p.opacity);
      this.ctx.fillStyle = p.color;
      this.ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
      this.ctx.restore();

      if (p.opacity <= 0.02 || p.y > this.canvas.height + 20) {
        this.particles.splice(i, 1);
      }
    }

    if (this.particles.length > 0) {
      this.animId = requestAnimationFrame(() => this.loop());
    } else {
      this.animId = null;
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
  }
};

// DOM Elements Cache
const elements = {
  occasionInput: document.getElementById('occasion-input'),
  billInput: document.getElementById('bill-input'),
  peopleInput: document.getElementById('people-input'),
  currencySelect: document.getElementById('currency-select'),
  currencySymbol: document.getElementById('currency-symbol'),
  
  btnDecrement: document.getElementById('btn-decrement'),
  btnIncrement: document.getElementById('btn-increment'),
  quickCountButtons: document.querySelectorAll('.btn-count-chip'),
  occasionChips: document.querySelectorAll('.preset-chip'),
  tipButtons: document.querySelectorAll('.btn-tip'),
  customTipRow: document.getElementById('custom-tip-row'),
  customTipInput: document.getElementById('custom-tip-input'),
  
  customNamesToggle: document.getElementById('custom-names-toggle'),
  customNamesContainer: document.getElementById('custom-names-container'),
  
  validationAlert: document.getElementById('validation-alert'),
  alertMessage: document.getElementById('alert-message'),
  
  btnSplit: document.getElementById('btn-split'),
  btnReset: document.getElementById('btn-reset'),
  btnSample: document.getElementById('btn-sample'),
  soundToggle: document.getElementById('sound-toggle'),
  soundIcon: document.getElementById('sound-icon'),
  themeToggle: document.getElementById('theme-toggle'),
  themeIcon: document.getElementById('theme-icon'),
  
  // Receipt elements
  receiptEmpty: document.getElementById('receipt-empty'),
  receiptContent: document.getElementById('receipt-content'),
  receiptOccasionTitle: document.getElementById('receipt-occasion-title'),
  receiptTimestamp: document.getElementById('receipt-timestamp'),
  receiptPeopleCount: document.getElementById('receipt-people-count'),
  
  shareAmountDisplay: document.getElementById('share-amount-display'),
  shareNoteDisplay: document.getElementById('share-note-display'),
  btnRoundUp: document.getElementById('btn-roundup'),
  
  settleCollectedAmount: document.getElementById('settle-collected-amount'),
  settleTotalAmount: document.getElementById('settle-total-amount'),
  settleUpPercent: document.getElementById('settle-up-percent'),
  progressBarFill: document.getElementById('progress-bar-fill'),
  settleAllPaidBanner: document.getElementById('settle-all-paid-banner'),
  
  exactProofBox: document.getElementById('exact-proof-box'),
  proofTitle: document.getElementById('proof-title'),
  proofDesc: document.getElementById('proof-desc'),
  
  filterTabs: document.querySelectorAll('.btn-filter-tab'),
  countAll: document.getElementById('count-all'),
  countPending: document.getElementById('count-pending'),
  countPaid: document.getElementById('count-paid'),
  friendsList: document.getElementById('friends-list'),
  
  sumBaseBill: document.getElementById('sum-base-bill'),
  sumTipRow: document.getElementById('sum-tip-row'),
  sumTipAmount: document.getElementById('sum-tip-amount'),
  sumTotalBill: document.getElementById('sum-total-bill'),
  sumExactShares: document.getElementById('sum-exact-shares'),
  
  btnCopySummary: document.getElementById('btn-copy-summary'),
  btnShareModal: document.getElementById('btn-share-modal'),
  btnSaveHistory: document.getElementById('btn-save-history'),
  
  historyList: document.getElementById('history-list'),
  btnClearHistory: document.getElementById('btn-clear-history'),
  
  // Modal Elements
  shareModal: document.getElementById('share-modal'),
  btnCloseModal: document.getElementById('btn-close-modal'),
  modalTextPreview: document.getElementById('modal-text-preview'),
  btnModalCopy: document.getElementById('btn-modal-copy'),
  scrollIndicatorBar: document.getElementById('scroll-indicator-bar'),
  
  toast: document.getElementById('toast'),
  toastMessage: document.getElementById('toast-message')
};

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
  confetti.init();
  initTheme();
  initCurrency();
  initSound();
  initScrollAutoHiding();
  setupEventListeners();
  renderCustomNameInputs();
  renderHistory();
  loadHistoryFromBackend();

  // Condition 5: Still show the result after the page is reloaded
  restoreSavedSplit();
});

/* ==========================================================================
   Sound & Audio Feedback
   ========================================================================== */
function initSound() {
  const savedSound = localStorage.getItem(STORAGE_KEYS.SOUND);
  state.soundEnabled = savedSound !== 'false';
  updateSoundUI();
}

function toggleSound() {
  state.soundEnabled = !state.soundEnabled;
  localStorage.setItem(STORAGE_KEYS.SOUND, state.soundEnabled ? 'true' : 'false');
  updateSoundUI();
  if (state.soundEnabled) playSound('click');
  showToast(state.soundEnabled ? 'Sound effects on' : 'Sound effects muted');
}

function updateSoundUI() {
  if (!elements.soundToggle || !elements.soundIcon) return;
  elements.soundToggle.classList.toggle('active', state.soundEnabled);
  if (state.soundEnabled) {
    elements.soundIcon.innerHTML = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>`;
  } else {
    elements.soundIcon.innerHTML = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="1" y1="1" x2="23" y2="23"></line><path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6"></path><path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23"></path><line x1="12" y1="19" x2="12" y2="23"></line><line x1="8" y1="23" x2="16" y2="23"></line></svg>`;
  }
}

/* ==========================================================================
   Auto-Hiding Scrollbar & Progress Indicator (Animation)
   ========================================================================== */
function initScrollAutoHiding() {
  let scrollTimer = null;
  window.addEventListener('scroll', () => {
    // 1. Reveal scrollbar on scroll
    document.documentElement.classList.add('is-scrolling');
    document.body.classList.add('is-scrolling');

    // 2. Update top progress bar width
    if (elements.scrollIndicatorBar) {
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const scrollPercent = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
      elements.scrollIndicatorBar.style.width = `${Math.min(100, Math.max(0, scrollPercent))}%`;
    }

    // 3. Auto-hide 850ms after user stops scrolling
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(() => {
      document.documentElement.classList.remove('is-scrolling');
      document.body.classList.remove('is-scrolling');
    }, 850);
  }, { passive: true });
}

/* ==========================================================================
   Theme Management
   ========================================================================== */
function initTheme() {
  const savedTheme = localStorage.getItem(STORAGE_KEYS.THEME) || 'dark';
  document.documentElement.setAttribute('data-theme', savedTheme);
  updateThemeIcon(savedTheme);
}

function toggleTheme() {
  playSound('click');
  const current = document.documentElement.getAttribute('data-theme') || 'dark';
  const newTheme = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', newTheme);
  localStorage.setItem(STORAGE_KEYS.THEME, newTheme);
  updateThemeIcon(newTheme);
}

function updateThemeIcon(theme) {
  if (!elements.themeIcon) return;
  if (theme === 'dark') {
    elements.themeIcon.innerHTML = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>`;
  } else {
    elements.themeIcon.innerHTML = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>`;
  }
}

/* ==========================================================================
   Currency Management
   ========================================================================== */
function initCurrency() {
  const savedCurrency = localStorage.getItem(STORAGE_KEYS.CURRENCY) || '$';
  state.currency = savedCurrency;
  if (elements.currencySelect) elements.currencySelect.value = savedCurrency;
  if (elements.currencySymbol) elements.currencySymbol.textContent = savedCurrency;
}

function handleCurrencyChange(e) {
  playSound('click');
  state.currency = e.target.value;
  if (elements.currencySymbol) elements.currencySymbol.textContent = state.currency;
  localStorage.setItem(STORAGE_KEYS.CURRENCY, state.currency);
  if (state.lastCalculatedData) {
    calculateAndRenderSplit(false, false);
  }
}

/* ==========================================================================
   Validation Logic (Condition 4)
   "show a message and no result . if bill of the number of people is empty xero or negative"
   ========================================================================== */
function validateInputs() {
  clearErrors();
  
  const rawBill = elements.billInput.value.trim();
  const rawPeople = elements.peopleInput.value.trim();
  
  // 1. Check Bill Amount
  if (rawBill === '') {
    showError('Please enter a bill amount. The bill cannot be empty.', elements.billInput);
    hideResult();
    return false;
  }
  
  const billVal = parseFloat(rawBill);
  if (isNaN(billVal)) {
    showError('Invalid bill amount. Please enter a valid number.', elements.billInput);
    hideResult();
    return false;
  }
  
  if (billVal === 0) {
    showError('Bill amount cannot be zero ($0.00). Please enter a bill amount greater than 0.', elements.billInput);
    hideResult();
    return false;
  }
  
  if (billVal < 0) {
    showError('Bill amount cannot be negative. Please enter a positive bill amount.', elements.billInput);
    hideResult();
    return false;
  }

  // 2. Check Number of People
  if (rawPeople === '') {
    showError('Please enter the number of people sharing the bill.', elements.peopleInput);
    hideResult();
    return false;
  }
  
  const peopleVal = parseInt(rawPeople, 10);
  if (isNaN(peopleVal)) {
    showError('Invalid number of people. Please enter a whole number.', elements.peopleInput);
    hideResult();
    return false;
  }
  
  if (peopleVal === 0) {
    showError('Number of people cannot be zero. At least 1 person is required to split the bill.', elements.peopleInput);
    hideResult();
    return false;
  }
  
  if (peopleVal < 0) {
    showError('Number of people cannot be negative. Please enter at least 1 person.', elements.peopleInput);
    hideResult();
    return false;
  }

  return true;
}

function showError(message, inputElement) {
  if (elements.validationAlert) {
    elements.alertMessage.textContent = message;
    elements.validationAlert.classList.add('show');
  }
  if (inputElement) {
    inputElement.classList.add('input-error');
    inputElement.focus();
  }
}

function clearErrors() {
  if (elements.validationAlert) {
    elements.validationAlert.classList.remove('show');
    elements.alertMessage.textContent = '';
  }
  if (elements.billInput) elements.billInput.classList.remove('input-error');
  if (elements.peopleInput) elements.peopleInput.classList.remove('input-error');
}

function hideResult() {
  if (elements.receiptEmpty) elements.receiptEmpty.style.display = 'flex';
  if (elements.receiptContent) elements.receiptContent.classList.remove('show');
  state.lastCalculatedData = null;
  localStorage.removeItem(STORAGE_KEYS.ACTIVE_BILL);
}

/* ==========================================================================
   Core Bill Splitting Math (Condition 2 & 3)
   "show each person's share and the shares add up exactly to bill"
   ========================================================================== */
function calculateSplit() {
  const occasionName = (elements.occasionInput.value.trim()) || 'Dinner with Friends';
  const rawBill = parseFloat(elements.billInput.value.trim());
  const people = parseInt(elements.peopleInput.value.trim(), 10);

  // Tip calculation
  let tipAmount = 0;
  if (state.tipPercent > 0) {
    tipAmount = rawBill * (state.tipPercent / 100);
  } else if (state.customTipAmount > 0) {
    tipAmount = state.customTipAmount;
  }

  let grandTotal = rawBill + tipAmount;

  // Exact penny calculation
  let totalCents = Math.round(grandTotal * 100);
  let baseCents = Math.floor(totalCents / people);
  let remainderCents = totalCents % people;

  // If Round-Up is active: round each person's share up to the nearest whole dollar
  let extraRoundUpTip = 0;
  if (state.roundUpActive) {
    const regularShareDollars = (baseCents + (remainderCents > 0 ? 1 : 0)) / 100;
    const roundedPerPerson = Math.ceil(regularShareDollars);
    if (roundedPerPerson > regularShareDollars) {
      const roundedTotalCents = (roundedPerPerson * 100) * people;
      extraRoundUpTip = (roundedTotalCents - totalCents) / 100;
      totalCents = roundedTotalCents;
      baseCents = roundedPerPerson * 100;
      remainderCents = 0;
      grandTotal = totalCents / 100;
    }
  }

  // Distribute pennies: first `remainderCents` people pay baseCents + 1 cent
  const breakdown = [];
  let calculatedSumCents = 0;

  for (let i = 0; i < people; i++) {
    const extraCent = i < remainderCents ? 1 : 0;
    const personCents = baseCents + extraCent;
    calculatedSumCents += personCents;

    const customName = state.customNames[i] || `Friend ${i + 1}`;

    breakdown.push({
      index: i,
      name: customName,
      cents: personCents,
      amount: (personCents / 100).toFixed(2),
      hasExtraCent: extraCent === 1,
      isPaid: !!state.paidStatus[i]
    });
  }

  const exactSumTotal = (calculatedSumCents / 100).toFixed(2);
  const grandTotalFormatted = (totalCents / 100).toFixed(2);

  return {
    occasion: occasionName,
    rawBill: rawBill.toFixed(2),
    tipPercent: state.tipPercent,
    tipAmount: (tipAmount + extraRoundUpTip).toFixed(2),
    grandTotal: grandTotalFormatted,
    peopleCount: people,
    baseShare: (baseCents / 100).toFixed(2),
    remainderCents: remainderCents,
    breakdown: breakdown,
    exactSumTotal: exactSumTotal,
    isExactMatch: calculatedSumCents === totalCents,
    roundUpExtra: extraRoundUpTip.toFixed(2),
    timestamp: new Date().toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
  };
}

/* ==========================================================================
   Rolling Number Counter Animation
   ========================================================================== */
function animateCounter(element, startVal, targetVal, prefix = '$', duration = 350) {
  if (isNaN(startVal) || isNaN(targetVal)) {
    element.textContent = `${prefix}${targetVal.toFixed(2)}`;
    return;
  }

  const startTime = performance.now();
  const diff = targetVal - startVal;

  function update(now) {
    const elapsed = now - startTime;
    const progress = Math.min(elapsed / duration, 1);
    // Ease out cubic
    const ease = 1 - Math.pow(1 - progress, 3);
    const current = startVal + diff * ease;
    element.textContent = `${prefix}${current.toFixed(2)}`;

    if (progress < 1) {
      requestAnimationFrame(update);
    } else {
      element.textContent = `${prefix}${targetVal.toFixed(2)}`;
    }
  }

  requestAnimationFrame(update);
}

/* ==========================================================================
   Render Results & Receipts
   ========================================================================== */
async function calculateAndRenderSplit(saveActive = true, animate = true) {
  if (!validateInputs()) {
    return;
  }

  const result = calculateSplit();
  state.lastCalculatedData = result;

  // Reveal result card
  if (elements.receiptEmpty) elements.receiptEmpty.style.display = 'none';
  if (elements.receiptContent) elements.receiptContent.classList.add('show');

  // Header Details
  elements.receiptOccasionTitle.textContent = result.occasion;
  elements.receiptTimestamp.textContent = result.timestamp;
  elements.receiptPeopleCount.textContent = `${result.peopleCount} ${result.peopleCount === 1 ? 'person' : 'people'}`;

  // Key Share Metric with Animation
  const baseNum = parseFloat(result.baseShare);
  if (result.remainderCents === 0) {
    if (animate) {
      animateCounter(elements.shareAmountDisplay, state.previousShareAmount, baseNum, state.currency);
    } else {
      elements.shareAmountDisplay.textContent = `${state.currency}${result.baseShare}`;
    }
    elements.shareNoteDisplay.textContent = state.roundUpActive 
      ? 'Rounded up to nearest dollar (extra added to gratuity).' 
      : 'Each person pays the exact same equal share.';
  } else {
    const highShare = ((parseInt(result.baseShare.replace('.', ''), 10) + 1) / 100).toFixed(2);
    elements.shareAmountDisplay.textContent = `${state.currency}${result.baseShare} - ${state.currency}${highShare}`;
    elements.shareNoteDisplay.textContent = `${result.remainderCents} ${result.remainderCents === 1 ? 'person covers' : 'people cover'} the odd penny (${result.remainderCents}¢ remainder)`;
  }
  state.previousShareAmount = baseNum;

  // Exact Proof Box (Condition 3)
  renderExactProof(result);

  // Friends Breakdown List & Filter Tabs
  renderFriendsBreakdown(result.breakdown);

  // Settle-Up Progress Bar Update
  updateSettleUpProgress(result.breakdown, parseFloat(result.grandTotal));

  // Summary Table
  elements.sumBaseBill.textContent = `${state.currency}${result.rawBill}`;
  if (parseFloat(result.tipAmount) > 0) {
    elements.sumTipRow.style.display = 'flex';
    const tipDesc = state.roundUpActive && parseFloat(result.roundUpExtra) > 0 
      ? `Tip + Round-Up` 
      : (result.tipPercent > 0 ? `${result.tipPercent}% Tip` : 'Custom Tip');
    elements.sumTipAmount.textContent = `${state.currency}${result.tipAmount} (${tipDesc})`;
  } else {
    elements.sumTipRow.style.display = 'none';
  }
  elements.sumTotalBill.textContent = `${state.currency}${result.grandTotal}`;
  elements.sumExactShares.textContent = `${state.currency}${result.exactSumTotal}`;

  // Round-Up Button state
  if (elements.btnRoundUp) {
    elements.btnRoundUp.classList.toggle('active', state.roundUpActive);
  }

  // Sound and Confetti
  if (animate) {
    playSound('success');
    confetti.burst(35);
  }

  // Save active state to localStorage (Condition 5)
  if (saveActive) {
    saveActiveState();
    await saveBillToBackend(result);
    showToast(`Bill split for "${result.occasion}" calculated!`);
  }
}

async function saveBillToBackend(result) {
  try {
    const participants = result.breakdown.map(person => ({
      index: person.index,
      name: person.name,
      amount: Number(person.amount),
      paid: person.isPaid
    }));

    const isNewBill = !state.backendBillId;

    const response = await fetch(
      isNewBill
        ? `${API_BASE_URL}/bills`
        : `${API_BASE_URL}/bills/${state.backendBillId}`,
      {
        method: isNewBill ? 'POST' : 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          title: result.occasion,
          totalAmount: Number(result.grandTotal),
          currency: state.currency,
          participants
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Failed to sync bill');
    }

    state.backendBillId = data.data._id;

    console.log(
      isNewBill ? 'Bill created:' : 'Bill updated:',
      state.backendBillId
    );

  } catch (error) {
    console.error('Backend Sync Error:', error);
    showToast('Could not sync bill with server.');
  }
}

async function syncParticipantStatus(index, paid) {
  try {
    if (!state.backendBillId) {
      console.warn('No backend bill ID found.');
      return;
    }

    const response = await fetch(
      `${API_BASE_URL}/bills/${state.backendBillId}/participants/${index}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ paid })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Failed to update payment status');
    }

    console.log('Payment status synced:', index, paid);

  } catch (error) {
    console.error('Payment Sync Error:', error);
    showToast('Could not sync payment status.');
  }
}

function renderExactProof(result) {
  if (result.isExactMatch) {
    elements.exactProofBox.style.display = 'block';
    elements.proofTitle.innerHTML = `
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
      <span>Exact Match Verified</span>
    `;
    
    if (result.remainderCents === 0) {
      elements.proofDesc.textContent = `All ${result.peopleCount} shares are strictly equal at ${state.currency}${result.baseShare} each with zero remainder cents (Total: ${state.currency}${result.exactSumTotal}).`;
    } else {
      const regularCount = result.peopleCount - result.remainderCents;
      const extraShare = (parseFloat(result.baseShare) + 0.01).toFixed(2);
      elements.proofDesc.textContent = `${result.remainderCents} ${result.remainderCents === 1 ? 'person pays' : 'people pay'} ${state.currency}${extraShare} and ${regularCount} ${regularCount === 1 ? 'person pays' : 'people pay'} ${state.currency}${result.baseShare}. Shares sum to ${state.currency}${result.exactSumTotal} (= Bill ${state.currency}${result.grandTotal}).`;
    }
  } else {
    elements.exactProofBox.style.display = 'none';
  }
}

function renderFriendsBreakdown(breakdown) {
  // Update Tab Counts
  const totalCount = breakdown.length;
  const paidCount = breakdown.filter(b => b.isPaid).length;
  const pendingCount = totalCount - paidCount;

  if (elements.countAll) elements.countAll.textContent = totalCount;
  if (elements.countPending) elements.countPending.textContent = pendingCount;
  if (elements.countPaid) elements.countPaid.textContent = paidCount;

  // Filter based on active tab
  const filtered = breakdown.filter(item => {
    if (state.filterTab === 'pending') return !item.isPaid;
    if (state.filterTab === 'paid') return item.isPaid;
    return true; // 'all'
  });

  elements.friendsList.innerHTML = '';

  if (filtered.length === 0) {
    elements.friendsList.innerHTML = `<div style="text-align: center; padding: 1.5rem 0.5rem; color: var(--text-muted); font-size: 0.82rem;">No friends in this category.</div>`;
    return;
  }

  filtered.forEach((item, animIndex) => {
    const row = document.createElement('div');
    row.className = `friend-row ${item.isPaid ? 'is-paid' : ''}`;
    row.style.animationDelay = `${animIndex * 40}ms`;

    const initials = item.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase() || 'P';

    row.innerHTML = `
      <div class="friend-info">
        <div class="friend-avatar">${initials}</div>
        <div class="friend-name-col">
          <span class="friend-name" title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</span>
          ${item.hasExtraCent ? '<span class="friend-tag">+1¢ odd penny</span>' : ''}
        </div>
      </div>
      <div class="friend-pay-action">
        <span class="friend-amount tabular-num">${state.currency}${item.amount}</span>
        <button type="button" class="btn-paid-toggle ${item.isPaid ? 'paid' : ''}" data-index="${item.index}">
          ${item.isPaid ? '✓ Paid' : 'Mark Paid'}
        </button>
      </div>
    `;

    // Toggle Paid handler
    const paidBtn = row.querySelector('.btn-paid-toggle');
    paidBtn.addEventListener('click', () => {
      playSound('click');
      state.paidStatus[item.index] = !state.paidStatus[item.index];
      calculateAndRenderSplit(true, false);
      syncParticipantStatus(item.index, state.paidStatus[item.index]);

      // Check if all friends just became paid
      const allNowPaid = state.lastCalculatedData.breakdown.every(b => b.isPaid);
      if (allNowPaid) {
        playSound('celebrate');
        confetti.burst(65);
        showToast('🎉 All friends have paid! Bill fully collected.');
      }
    });

    elements.friendsList.appendChild(row);
  });
}

function updateSettleUpProgress(breakdown, grandTotal) {
  const totalCount = breakdown.length;
  const paidItems = breakdown.filter(b => b.isPaid);
  const collectedCents = paidItems.reduce((acc, curr) => acc + curr.cents, 0);
  const collectedAmount = (collectedCents / 100).toFixed(2);
  const percent = totalCount > 0 ? Math.round((paidItems.length / totalCount) * 100) : 0;

  if (elements.settleCollectedAmount) elements.settleCollectedAmount.textContent = `${state.currency}${collectedAmount}`;
  if (elements.settleTotalAmount) elements.settleTotalAmount.textContent = `${state.currency}${grandTotal.toFixed(2)}`;
  if (elements.settleUpPercent) elements.settleUpPercent.textContent = `${percent}%`;
  if (elements.progressBarFill) elements.progressBarFill.style.width = `${percent}%`;

  if (elements.settleAllPaidBanner) {
    elements.settleAllPaidBanner.classList.toggle('show', percent === 100 && totalCount > 0);
  }
}

/* ==========================================================================
   Custom Names Dynamic Inputs
   ========================================================================== */
function renderCustomNameInputs() {
  const people = parseInt(elements.peopleInput.value, 10) || 4;
  elements.customNamesContainer.innerHTML = '';

  for (let i = 0; i < people; i++) {
    const row = document.createElement('div');
    row.className = 'name-input-row';

    const currentName = state.customNames[i] || `Friend ${i + 1}`;

    row.innerHTML = `
      <div class="name-badge">${i + 1}</div>
      <input type="text" class="form-input custom-person-name" data-index="${i}" value="${escapeHtml(currentName)}" placeholder="Friend ${i + 1} name" />
    `;

    const input = row.querySelector('.custom-person-name');
    input.addEventListener('input', (e) => {
      const idx = parseInt(e.target.dataset.index, 10);
      state.customNames[idx] = e.target.value.trim() || `Friend ${idx + 1}`;
      if (state.lastCalculatedData) {
        calculateAndRenderSplit(true, false);
      }
    });

    elements.customNamesContainer.appendChild(row);
  }
}

/* ==========================================================================
   Persistence & Reload Handling (Condition 5)
   "still show the result after the page is reloaded"
   ========================================================================== */
function saveActiveState() {
  const activePayload = {
    occasion: elements.occasionInput.value.trim(),
    billAmount: elements.billInput.value.trim(),
    peopleCount: elements.peopleInput.value.trim(),
    tipPercent: state.tipPercent,
    customTipAmount: state.customTipAmount,
    currency: state.currency,
    customNames: state.customNames,
    paidStatus: state.paidStatus,
    roundUpActive: state.roundUpActive,
    timestamp: new Date().toISOString()
  };

  localStorage.setItem(STORAGE_KEYS.ACTIVE_BILL, JSON.stringify(activePayload));
}

function restoreSavedSplit() {
  try {
    const savedJson = localStorage.getItem(STORAGE_KEYS.ACTIVE_BILL);
    if (!savedJson) return;

    const data = JSON.parse(savedJson);

    // Validate saved data before populating
    if (!data || !data.billAmount || !data.peopleCount) return;

    elements.occasionInput.value = data.occasion || '';
    elements.billInput.value = data.billAmount || '';
    elements.peopleInput.value = data.peopleCount || 4;

    if (data.tipPercent !== undefined) {
      state.tipPercent = data.tipPercent;
      elements.tipButtons.forEach(btn => {
        btn.classList.toggle('active', parseInt(btn.dataset.tip, 10) === state.tipPercent);
      });
    }

    if (data.currency) {
      state.currency = data.currency;
      if (elements.currencySelect) elements.currencySelect.value = data.currency;
      if (elements.currencySymbol) elements.currencySymbol.textContent = data.currency;
    }

    if (Array.isArray(data.customNames)) {
      state.customNames = data.customNames;
    }

    if (data.paidStatus) {
      state.paidStatus = data.paidStatus;
    }

    if (data.roundUpActive !== undefined) {
      state.roundUpActive = data.roundUpActive;
    }

    updateQuickCountButtons(parseInt(data.peopleCount, 10));
    renderCustomNameInputs();

    // Auto-calculate to show result immediately after reload
    calculateAndRenderSplit(false, false);
    showToast('Restored previous dinner bill split.');
  } catch (err) {
    console.warn('Failed to restore split state from localStorage', err);
  }
}

/* ==========================================================================
   History Storage & Management
   ========================================================================== */
function saveToHistory() {
  playSound('click');
  if (!state.lastCalculatedData) return;

  try {
    const history = JSON.parse(localStorage.getItem(STORAGE_KEYS.HISTORY) || '[]');
    
    const historyItem = {
      id: 'split_' + Date.now(),
      occasion: state.lastCalculatedData.occasion,
      grandTotal: state.lastCalculatedData.grandTotal,
      currency: state.currency,
      peopleCount: state.lastCalculatedData.peopleCount,
      baseShare: state.lastCalculatedData.baseShare,
      date: new Date().toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }),
      payload: {
        occasion: elements.occasionInput.value.trim(),
        billAmount: elements.billInput.value.trim(),
        peopleCount: elements.peopleInput.value.trim(),
        tipPercent: state.tipPercent,
        customNames: state.customNames,
        roundUpActive: state.roundUpActive
      }
    };

    history.unshift(historyItem);
    if (history.length > 12) history.pop();

    localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(history));
    renderHistory();
    showToast('Saved to split history!');
  } catch (err) {
    console.error('Error saving history', err);
  }
}

async function loadHistoryFromBackend() {
  try {
    const response = await fetch(`${API_BASE_URL}/bills`);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Failed to load bills');
    }

    elements.historyList.innerHTML = '';

    const backendHistory = data.data;

    

    backendHistory.forEach(bill => {
      const card = document.createElement('div');
      card.className = 'history-card';

      const date = new Date(bill.createdAt).toLocaleDateString([], {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      });

      const baseShare = bill.participants.length
        ? (bill.totalAmount / bill.participants.length).toFixed(2)
        : '0.00';

      card.innerHTML = `
        <div class="history-card-top">
          <div class="history-card-occasion">${escapeHtml(bill.title)}</div>
          <div class="history-card-date">${date}</div>
        </div>

        <div class="history-card-stats">
          <span class="history-stat-label">
            ${bill.participants.length} people · Total: ${bill.currency}${bill.totalAmount.toFixed(2)}
          </span>
          <span class="history-stat-value tabular-num">
            ${bill.currency}${baseShare}/ea
          </span>
        </div>

        <button class="history-delete-btn" type="button">
          Delete
        </button>
      `;

      const deleteBtn = card.querySelector('.history-delete-btn');

      deleteBtn.addEventListener('click', async (e) => {
        e.stopPropagation();

        const confirmDelete = confirm(
          `Delete "${bill.title}" permanently?`
        );

        if (!confirmDelete) return;

        try {
          const response = await fetch(
            `${API_BASE_URL}/bills/${bill._id}`,
            { method: 'DELETE' }
          );

          const data = await response.json();

          if (!response.ok) {
            throw new Error(data.message || 'Failed to delete bill');
          }

          card.remove();

          if (state.backendBillId === bill._id) {
            state.backendBillId = null;
          }

          showToast('Bill deleted successfully!');

        } catch (error) {
          console.error('Delete Error:', error);
          showToast('Could not delete bill.');
        }
      });

      card.addEventListener('click', () => {
        playSound('click');

        elements.occasionInput.value = bill.title;
        elements.billInput.value = bill.totalAmount;
        elements.peopleInput.value = bill.participants.length;

        state.backendBillId = bill._id;
        console.log('Selected History Bill ID:', state.backendBillId);
        state.currency = bill.currency;
        state.tipPercent = 0;
        state.customTipAmount = 0;
        state.customNames = bill.participants.map(p => p.name);
        state.paidStatus = {};

        bill.participants.forEach(person => {
          state.paidStatus[person.index] = person.paid;
        });

        if (elements.currencySelect) {
          elements.currencySelect.value = bill.currency;
        }

        updateQuickCountButtons(bill.participants.length);
        renderCustomNameInputs();
        calculateAndRenderSplit(true, true);

        window.scrollTo({ top: 0, behavior: 'smooth' });
        showToast(`Loaded "${bill.title}" from history.`);
      });

      elements.historyList.appendChild(card);
    });

    data.data.forEach(bill => {
    console.log(
    bill.title,
    bill.totalAmount,
    bill.currency,
    bill.participants.length
      );
    });

  } catch (error) {
    console.error('History Fetch Error:', error);
  }
}

function renderHistory() {
  if (!elements.historyList) return;

  try {
    const history = JSON.parse(localStorage.getItem(STORAGE_KEYS.HISTORY) || '[]');
    if (history.length === 0) {
      elements.historyList.innerHTML = `<div class="history-empty">No saved splits yet. Click "Save" on any split to keep track.</div>`;
      return;
    }

    elements.historyList.innerHTML = '';
    history.forEach(item => {
      const card = document.createElement('div');
      card.className = 'history-card';
      card.innerHTML = `
        <div class="history-card-top">
          <div class="history-card-occasion">${escapeHtml(item.occasion)}</div>
          <div class="history-card-date">${item.date}</div>
        </div>
        <div class="history-card-stats">
          <span class="history-stat-label">${item.peopleCount} people · Total: ${item.currency}${item.grandTotal}</span>
          <span class="history-stat-value tabular-num">${item.currency}${item.baseShare}/ea</span>
        </div>
      `;



      card.addEventListener('click', () => {
        playSound('click');
        elements.occasionInput.value = item.payload.occasion;
        elements.billInput.value = item.payload.billAmount;
        elements.peopleInput.value = item.payload.peopleCount;
        state.tipPercent = item.payload.tipPercent || 0;
        state.customNames = item.payload.customNames || [];
        state.roundUpActive = item.payload.roundUpActive || false;
        updateQuickCountButtons(parseInt(item.payload.peopleCount, 10));
        renderCustomNameInputs();
        calculateAndRenderSplit(true, true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        showToast(`Loaded "${item.occasion}" from history.`);
      });

      elements.historyList.appendChild(card);
    });
  } catch (err) {
    console.error('Failed to render history', err);
  }
}

function clearHistory() {
  playSound('click');
  localStorage.removeItem(STORAGE_KEYS.HISTORY);
  renderHistory();
  showToast('Split history cleared.');
}

/* ==========================================================================
   Summary Text & WhatsApp Sharing
   ========================================================================== */
function generateSummaryText() {
  if (!state.lastCalculatedData) return '';

  const data = state.lastCalculatedData;
  let text = `🧾 *${data.occasion}* - Bill Split Summary\n`;
  text += `━━━━━━━━━━━━━━━━━━━━━\n`;
  text += `💰 Total Bill: ${state.currency}${data.grandTotal}\n`;
  if (parseFloat(data.tipAmount) > 0) {
    text += `🏷️ Tip & Service: ${state.currency}${data.tipAmount}\n`;
  }
  text += `👥 Split among ${data.peopleCount} people:\n\n`;

  data.breakdown.forEach((p) => {
    const status = p.isPaid ? ' [PAID ✓]' : ' [PENDING]';
    text += `• ${p.name}: ${state.currency}${p.amount}${status}\n`;
  });

  text += `\n✨ Exact Cent Verification: Sum = ${state.currency}${data.exactSumTotal} (100% matched)\n`;
  text += `Calculated via EquiSplit 🍷`;
  return text;
}

function copySummary() {
  playSound('click');
  const text = generateSummaryText();
  if (!text) return;

  navigator.clipboard.writeText(text).then(() => {
    const origHTML = elements.btnCopySummary.innerHTML;
    elements.btnCopySummary.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
      <span>Copied!</span>
    `;
    elements.btnCopySummary.classList.add('copied');
    showToast('Breakdown copied! Ready to paste into WhatsApp / group chat.');

    setTimeout(() => {
      elements.btnCopySummary.innerHTML = origHTML;
      elements.btnCopySummary.classList.remove('copied');
    }, 2500);
  }).catch(() => {
    showToast('Failed to copy. Please allow clipboard permissions.');
  });
}

function openShareModal() {
  playSound('click');
  const text = generateSummaryText();
  if (!text) return;

  elements.modalTextPreview.textContent = text;
  elements.shareModal.classList.add('show');
}

function closeShareModal() {
  playSound('click');
  elements.shareModal.classList.remove('show');
}

/* ==========================================================================
   UI Event Handlers & Helpers
   ========================================================================== */
function setupEventListeners() {
  // Primary calculate CTA button (Condition 2)
  elements.btnSplit.addEventListener('click', () => {
    calculateAndRenderSplit(true, true);
  });

  // Sound toggle
  if (elements.soundToggle) {
    elements.soundToggle.addEventListener('click', toggleSound);
  }

  // Round-Up toggle
  if (elements.btnRoundUp) {
    elements.btnRoundUp.addEventListener('click', () => {
      playSound('click');
      state.roundUpActive = !state.roundUpActive;
      calculateAndRenderSplit(true, true);
      showToast(state.roundUpActive ? 'Shares rounded up to nearest whole dollar' : 'Standard penny split restored');
    });
  }

  // Filter tabs for friends
  elements.filterTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      playSound('click');
      elements.filterTabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      state.filterTab = tab.dataset.filter;
      if (state.lastCalculatedData) {
        renderFriendsBreakdown(state.lastCalculatedData.breakdown);
      }
    });
  });

  // Share Modal triggers
  if (elements.btnShareModal) {
    elements.btnShareModal.addEventListener('click', openShareModal);
  }
  if (elements.btnCloseModal) {
    elements.btnCloseModal.addEventListener('click', closeShareModal);
  }
  if (elements.shareModal) {
    elements.shareModal.addEventListener('click', (e) => {
      if (e.target === elements.shareModal) closeShareModal();
    });
  }
  if (elements.btnModalCopy) {
    elements.btnModalCopy.addEventListener('click', () => {
      copySummary();
      closeShareModal();
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && elements.shareModal.classList.contains('show')) {
      closeShareModal();
    }
  });

  // Real-time input clearing of errors
  elements.billInput.addEventListener('input', () => {
    clearErrors();
  });

  elements.peopleInput.addEventListener('input', () => {
    clearErrors();
    const count = parseInt(elements.peopleInput.value, 10);
    if (!isNaN(count) && count > 0) {
      updateQuickCountButtons(count);
      renderCustomNameInputs();
    }
  });

  // Enter key trigger
  [elements.occasionInput, elements.billInput, elements.peopleInput].forEach(inp => {
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        calculateAndRenderSplit(true, true);
      }
    });
  });

  // Stepper buttons
  elements.btnDecrement.addEventListener('click', () => {
    playSound('click');
    let current = parseInt(elements.peopleInput.value, 10) || 1;
    if (current > 1) {
      current--;
      elements.peopleInput.value = current;
      updateQuickCountButtons(current);
      renderCustomNameInputs();
      clearErrors();
      if (state.lastCalculatedData) calculateAndRenderSplit(true, false);
    }
  });

  elements.btnIncrement.addEventListener('click', () => {
    playSound('click');
    let current = parseInt(elements.peopleInput.value, 10) || 1;
    current++;
    elements.peopleInput.value = current;
    updateQuickCountButtons(current);
    renderCustomNameInputs();
    clearErrors();
    if (state.lastCalculatedData) calculateAndRenderSplit(true, false);
  });

  // Quick count buttons
  elements.quickCountButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      playSound('click');
      const count = parseInt(btn.dataset.count, 10);
      elements.peopleInput.value = count;
      updateQuickCountButtons(count);
      renderCustomNameInputs();
      clearErrors();
      if (state.lastCalculatedData) calculateAndRenderSplit(true, false);
    });
  });

  // Preset occasion badges
  elements.occasionChips.forEach(chip => {
    chip.addEventListener('click', () => {
      playSound('click');
      elements.occasionInput.value = chip.dataset.occasion;
      elements.occasionChips.forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      clearErrors();
    });
  });

  // Tip buttons
  elements.tipButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      playSound('click');
      elements.tipButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      const tipVal = btn.dataset.tip;
      if (tipVal === 'custom') {
        elements.customTipRow.classList.add('show');
        state.tipPercent = 0;
      } else {
        elements.customTipRow.classList.remove('show');
        state.tipPercent = parseInt(tipVal, 10);
        state.customTipAmount = 0;
      }

      if (state.lastCalculatedData) calculateAndRenderSplit(true, false);
    });
  });

  if (elements.customTipInput) {
    elements.customTipInput.addEventListener('input', (e) => {
      state.customTipAmount = parseFloat(e.target.value) || 0;
      if (state.lastCalculatedData) calculateAndRenderSplit(true, false);
    });
  }

  // Custom names accordion toggle
  elements.customNamesToggle.addEventListener('click', () => {
    playSound('click');
    elements.customNamesContainer.classList.toggle('show');
  });

  // Currency select
  if (elements.currencySelect) {
    elements.currencySelect.addEventListener('change', handleCurrencyChange);
  }

  // Theme toggle
  if (elements.themeToggle) {
    elements.themeToggle.addEventListener('click', toggleTheme);
  }

  // Reset button
  elements.btnReset.addEventListener('click', resetAll);

  // Sample dinner button
  elements.btnSample.addEventListener('click', loadSampleDinner);

  // Copy and Save buttons
  elements.btnCopySummary.addEventListener('click', copySummary);
  elements.btnSaveHistory.addEventListener('click', saveToHistory);

  // Clear history
  if (elements.btnClearHistory) {
    elements.btnClearHistory.addEventListener('click', clearHistory);
  }
}

function updateQuickCountButtons(count) {
  elements.quickCountButtons.forEach(btn => {
    btn.classList.toggle('active', parseInt(btn.dataset.count, 10) === count);
  });
}

function resetAll() {
  playSound('click');
  elements.occasionInput.value = '';
  elements.billInput.value = '';
  elements.peopleInput.value = '4';
  state.tipPercent = 0;
  state.customTipAmount = 0;
  state.customNames = [];
  state.paidStatus = {};
  state.backendBillId = null;
  state.roundUpActive = false;
  state.filterTab = 'all';
  
  elements.tipButtons.forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tip === '0');
  });
  elements.customTipRow.classList.remove('show');
  elements.customNamesContainer.classList.remove('show');
  elements.occasionChips.forEach(c => c.classList.remove('active'));
  elements.filterTabs.forEach(t => t.classList.toggle('active', t.dataset.filter === 'all'));

  updateQuickCountButtons(4);
  renderCustomNameInputs();
  clearErrors();
  hideResult();

  showToast('Form cleared. Ready for a new bill.');
}

function loadSampleDinner() {
  playSound('click');
  elements.occasionInput.value = 'Friday Sushi & Sake Feast';
  elements.billInput.value = '178.50';
  elements.peopleInput.value = '5';
  
  state.tipPercent = 15;
  elements.tipButtons.forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tip === '15');
  });
  elements.customTipRow.classList.remove('show');

  state.customNames = ['Maya', 'David', 'Elena', 'Marcus', 'Chloe'];
  state.paidStatus = { 0: true, 1: true }; // Maya & David marked paid
  state.roundUpActive = false;

  updateQuickCountButtons(5);
  renderCustomNameInputs();
  clearErrors();

  calculateAndRenderSplit(true, true);
  showToast('Loaded sample dinner with 5 friends.');
}

function showToast(message) {
  if (!elements.toast) return;
  elements.toastMessage.textContent = message;
  elements.toast.classList.add('show');

  clearTimeout(showToast.timeout);
  showToast.timeout = setTimeout(() => {
    elements.toast.classList.remove('show');
  }, 3200);
}

function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/[&<>"']/g, (m) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  })[m]);
}
