import { calculateBlend } from './lib/fuelCalculator.js';

const STORAGE_KEY = 'e85-calc:v1';

const fmtLiters = (value) =>
  value.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const fmtPct = (value) =>
  value.toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

function loadSavedState() {
  const defaults = {
    totalLiters: 50,
    targetEthanolPct: 85,
    gasolineEthanolPct: 30,
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      totalLiters:
        typeof parsed.totalLiters === 'number' && parsed.totalLiters > 0
          ? parsed.totalLiters
          : defaults.totalLiters,
      targetEthanolPct:
        typeof parsed.targetEthanolPct === 'number'
          ? parsed.targetEthanolPct
          : defaults.targetEthanolPct,
      gasolineEthanolPct:
        typeof parsed.gasolineEthanolPct === 'number'
          ? parsed.gasolineEthanolPct
          : defaults.gasolineEthanolPct,
    };
  } catch {
    return defaults;
  }
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignora indisponibilidade de storage
  }
}

const el = {
  badgeTarget: document.getElementById('badge-target'),
  resultOk: document.getElementById('result-ok'),
  resultError: document.getElementById('result-error'),
  ethanolShare: document.getElementById('ethanol-share'),
  ethanolLiters: document.getElementById('ethanol-liters'),
  gasolineShare: document.getElementById('gasoline-share'),
  gasolineLiters: document.getElementById('gasoline-liters'),
  gasolineSublabel: document.getElementById('gasoline-sublabel'),
  ratioEthanol: document.getElementById('ratio-ethanol'),
  ratioGasoline: document.getElementById('ratio-gasoline'),
  volumeInput: document.getElementById('volume-input'),
  volumeSlider: document.getElementById('volume-slider'),
  targetInput: document.getElementById('target-input'),
  targetSlider: document.getElementById('target-slider'),
  gasInput: document.getElementById('gas-input'),
  proofCard: document.getElementById('proof-card'),
  proofPump: document.getElementById('proof-pump'),
  proofGasLabel: document.getElementById('proof-gas-label'),
  proofGas: document.getElementById('proof-gas'),
  proofTotalLabel: document.getElementById('proof-total-label'),
  proofTotal: document.getElementById('proof-total'),
  naiveNote: document.getElementById('naive-note'),
};

const state = loadSavedState();

function syncInput(input, value) {
  if (document.activeElement === input) return;
  input.value = Number.isNaN(value) ? '' : String(value);
}

function render() {
  saveState(state);

  const { totalLiters, targetEthanolPct, gasolineEthanolPct } = state;

  // Header badge
  el.badgeTarget.textContent = Number.isNaN(targetEthanolPct)
    ? 'E—'
    : `E${targetEthanolPct}`;

  // Inputs & sliders
  syncInput(el.volumeInput, totalLiters);
  el.volumeSlider.value = String(
    Number.isFinite(totalLiters) ? Math.min(100, Math.max(5, totalLiters)) : 50
  );

  syncInput(el.targetInput, targetEthanolPct);
  el.targetSlider.min = String(
    Math.min(99, Math.max(0, gasolineEthanolPct || 0))
  );
  el.targetSlider.value = String(
    Number.isFinite(targetEthanolPct)
      ? Math.min(100, Math.max(0, targetEthanolPct))
      : 85
  );

  syncInput(el.gasInput, gasolineEthanolPct);

  // Active chips
  for (const group of document.querySelectorAll('[data-chip-group]')) {
    const key = group.dataset.chipGroup;
    for (const chip of group.querySelectorAll('.chip')) {
      chip.classList.toggle('active', state[key] === Number(chip.dataset.value));
    }
  }

  // Calculation
  const result = calculateBlend({
    totalLiters,
    targetEthanolPct,
    gasolineEthanolPct,
    pumpEthanolPct: 100,
  });

  if (result.ok) {
    el.resultOk.hidden = false;
    el.resultError.hidden = true;
    el.proofCard.hidden = false;

    el.ethanolShare.textContent = `${fmtPct(result.ethanolSharePct)}%`;
    el.ethanolLiters.textContent = fmtLiters(result.ethanolLiters);
    el.gasolineShare.textContent = `${fmtPct(result.gasolineSharePct)}%`;
    el.gasolineLiters.textContent = fmtLiters(result.gasolineLiters);
    el.gasolineSublabel.textContent = `gasolina E${gasolineEthanolPct}`;

    el.ratioEthanol.style.width = `${result.ethanolSharePct}%`;
    el.ratioGasoline.style.width = `${result.gasolineSharePct}%`;

    // Prova real
    el.proofPump.textContent = `${fmtLiters(result.ethanolFromPumpLiters)} L`;
    el.proofGasLabel.textContent = `Etanol vindo da gasolina (${gasolineEthanolPct}% de ${fmtLiters(result.gasolineLiters)} L)`;
    el.proofGas.textContent = `${fmtLiters(result.ethanolFromGasolineLiters)} L`;
    el.proofTotalLabel.textContent = `Total de etanol (${fmtPct(result.resultingEthanolPct)}% de ${fmtLiters(result.totalLiters)} L)`;
    el.proofTotal.textContent = `${fmtLiters(result.totalPureEthanolLiters)} L`;

    const showNaive =
      gasolineEthanolPct !== 0 &&
      result.naiveResultingEthanolPct > result.resultingEthanolPct + 0.05;

    el.naiveNote.hidden = !showNaive;
    if (showNaive) {
      el.naiveNote.replaceChildren(
        `Sem descontar o etanol da gasolina, colocando ${targetEthanolPct}% direto na bomba, a mistura real ficaria em `,
        Object.assign(document.createElement('strong'), {
          textContent: `E${fmtPct(result.naiveResultingEthanolPct)}`,
        }),
        '.'
      );
    }
  } else {
    el.resultOk.hidden = true;
    el.resultError.hidden = false;
    el.resultError.textContent = result.error;
    el.proofCard.hidden = true;
  }
}

// Event listeners
el.volumeInput.addEventListener('input', (e) => {
  state.totalLiters = parseFloat(e.target.value);
  render();
});

el.volumeSlider.addEventListener('input', (e) => {
  state.totalLiters = Number(e.target.value);
  el.volumeInput.value = String(state.totalLiters);
  render();
});

el.targetInput.addEventListener('input', (e) => {
  state.targetEthanolPct = parseFloat(e.target.value);
  render();
});

el.targetSlider.addEventListener('input', (e) => {
  state.targetEthanolPct = Number(e.target.value);
  el.targetInput.value = String(state.targetEthanolPct);
  render();
});

el.gasInput.addEventListener('input', (e) => {
  state.gasolineEthanolPct = parseFloat(e.target.value);
  render();
});

for (const group of document.querySelectorAll('[data-chip-group]')) {
  group.addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    const key = group.dataset.chipGroup;
    state[key] = Number(chip.dataset.value);
    render();
  });
}

render();
