import {
	type AppState,
	type ChipGroupKey,
	computeTargetSliderMin,
	DEFAULTS,
	fmtLiters,
	fmtPct,
	formatBadgeTarget,
	formatHeaderSub,
	isChipGroupKey,
	parseSavedState,
	STORAGE_KEY,
	type ViewName,
} from "./lib/appState.ts";
import { calculateBlend } from "./lib/fuelCalculator.ts";

function loadSavedState(): AppState {
	try {
		return parseSavedState(localStorage.getItem(STORAGE_KEY));
	} catch {
		return { ...DEFAULTS };
	}
}

function saveState(state: AppState): void {
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
	} catch {
		// ignora indisponibilidade de storage
	}
}

function getEl<T extends HTMLElement>(
	id: string,
	ctor: abstract new (...args: never[]) => T,
): T {
	const found = document.getElementById(id);
	if (!(found instanceof ctor)) {
		throw new Error(`Elemento #${id} inválido ou não encontrado.`);
	}
	return found;
}

const el = {
	viewCalc: getEl("view-calc", HTMLElement),
	viewSettings: getEl("view-settings", HTMLElement),
	openSettingsBtn: getEl("open-settings-btn", HTMLButtonElement),
	closeSettingsBtn: getEl("close-settings-btn", HTMLButtonElement),
	resetSettingsBtn: getEl("reset-settings-btn", HTMLButtonElement),
	headerSub: getEl("header-sub", HTMLElement),
	badgeTarget: getEl("badge-target", HTMLButtonElement),
	resultOk: getEl("result-ok", HTMLElement),
	resultError: getEl("result-error", HTMLElement),
	settingsError: getEl("settings-error", HTMLElement),
	ethanolShare: getEl("ethanol-share", HTMLElement),
	ethanolLiters: getEl("ethanol-liters", HTMLElement),
	gasolineShare: getEl("gasoline-share", HTMLElement),
	gasolineLiters: getEl("gasoline-liters", HTMLElement),
	gasolineSublabel: getEl("gasoline-sublabel", HTMLElement),
	ratioEthanol: getEl("ratio-ethanol", HTMLElement),
	ratioGasoline: getEl("ratio-gasoline", HTMLElement),
	volumeInput: getEl("volume-input", HTMLInputElement),
	volumeSlider: getEl("volume-slider", HTMLInputElement),
	targetInput: getEl("target-input", HTMLInputElement),
	targetSlider: getEl("target-slider", HTMLInputElement),
	gasInput: getEl("gas-input", HTMLInputElement),
	proofCard: getEl("proof-card", HTMLElement),
	proofPump: getEl("proof-pump", HTMLElement),
	proofGasLabel: getEl("proof-gas-label", HTMLElement),
	proofGas: getEl("proof-gas", HTMLElement),
	proofTotalLabel: getEl("proof-total-label", HTMLElement),
	proofTotal: getEl("proof-total", HTMLElement),
	naiveNote: getEl("naive-note", HTMLElement),
};

interface CachedChipGroup {
	key: ChipGroupKey;
	group: HTMLElement;
	chips: { element: HTMLElement; numValue: number }[];
}

const chipGroups: CachedChipGroup[] = [];
for (const group of document.querySelectorAll<HTMLElement>(
	"[data-chip-group]",
)) {
	const key = group.dataset.chipGroup;
	if (!isChipGroupKey(key)) continue;
	chipGroups.push({
		key,
		group,
		chips: Array.from(group.querySelectorAll<HTMLElement>(".chip"), (chip) => ({
			element: chip,
			numValue: Number(chip.dataset.value),
		})),
	});
}

const state: AppState = loadSavedState();
let lastSettingsTrigger: HTMLElement = el.openSettingsBtn;

function showView(view: ViewName, trigger?: HTMLElement): void {
	const isSettings = view === "settings";
	if (isSettings && trigger) {
		lastSettingsTrigger = trigger;
	}
	el.viewCalc.hidden = isSettings;
	el.viewSettings.hidden = !isSettings;

	if (isSettings) {
		el.closeSettingsBtn.focus();
	} else {
		lastSettingsTrigger.focus();
	}
}

function syncInput(
	input: HTMLInputElement,
	value: number,
	skipInput?: HTMLInputElement,
): void {
	if (input === skipInput) return;
	input.value = Number.isNaN(value) ? "" : String(value);
}

function render(skipInput?: HTMLInputElement): void {
	const { totalLiters, targetEthanolPct, gasolineEthanolPct } = state;

	// Header
	el.badgeTarget.textContent = formatBadgeTarget(targetEthanolPct);
	el.headerSub.textContent = formatHeaderSub(gasolineEthanolPct);

	// Inputs & sliders
	syncInput(el.volumeInput, totalLiters, skipInput);
	el.volumeSlider.value = String(
		Number.isFinite(totalLiters) ? Math.min(100, Math.max(5, totalLiters)) : 50,
	);

	syncInput(el.targetInput, targetEthanolPct, skipInput);
	const sliderMin = computeTargetSliderMin(gasolineEthanolPct);
	el.targetSlider.min = String(sliderMin);
	el.targetSlider.value = String(
		Number.isFinite(targetEthanolPct)
			? Math.min(100, Math.max(sliderMin, targetEthanolPct))
			: DEFAULTS.targetEthanolPct,
	);

	syncInput(el.gasInput, gasolineEthanolPct, skipInput);

	// Active chips
	for (const { key, chips } of chipGroups) {
		for (const { element, numValue } of chips) {
			const isActive = state[key] === numValue;
			element.classList.toggle("active", isActive);
			element.setAttribute("aria-pressed", String(isActive));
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
		saveState(state);

		el.resultOk.hidden = false;
		el.resultError.hidden = true;
		el.settingsError.hidden = true;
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
				Object.assign(document.createElement("strong"), {
					textContent: `E${fmtPct(result.naiveResultingEthanolPct)}`,
				}),
				".",
			);
		}
	} else {
		el.resultOk.hidden = true;
		el.resultError.hidden = false;
		el.resultError.textContent = result.error;
		el.proofCard.hidden = true;

		const settingsCheck =
			result.code === "INVALID_VOLUME"
				? calculateBlend({
						totalLiters: DEFAULTS.totalLiters,
						targetEthanolPct,
						gasolineEthanolPct,
						pumpEthanolPct: 100,
					})
				: result;

		if (settingsCheck.ok) {
			el.settingsError.hidden = true;
		} else {
			el.settingsError.hidden = false;
			el.settingsError.textContent = settingsCheck.error;
		}
	}
}

// Navegação
el.openSettingsBtn.addEventListener("click", () =>
	showView("settings", el.openSettingsBtn),
);
el.badgeTarget.addEventListener("click", () =>
	showView("settings", el.badgeTarget),
);
el.closeSettingsBtn.addEventListener("click", () => showView("calc"));

document.addEventListener("keydown", (e) => {
	if (e.key === "Escape" && !el.viewSettings.hidden) {
		showView("calc");
	}
});

el.resetSettingsBtn.addEventListener("click", () => {
	state.targetEthanolPct = DEFAULTS.targetEthanolPct;
	state.gasolineEthanolPct = DEFAULTS.gasolineEthanolPct;
	render();
});

// Controles
el.volumeInput.addEventListener("input", () => {
	state.totalLiters = Number.parseFloat(el.volumeInput.value);
	render(el.volumeInput);
});

el.volumeSlider.addEventListener("input", () => {
	state.totalLiters = Number(el.volumeSlider.value);
	render();
});

el.targetInput.addEventListener("input", () => {
	state.targetEthanolPct = Number.parseFloat(el.targetInput.value);
	render(el.targetInput);
});

const syncTargetFromSlider = (): void => {
	const next = Number(el.targetSlider.value);
	if (next !== state.targetEthanolPct) {
		state.targetEthanolPct = next;
		render();
	}
};

el.targetSlider.addEventListener("input", syncTargetFromSlider);
el.targetSlider.addEventListener("click", syncTargetFromSlider);

el.gasInput.addEventListener("input", () => {
	state.gasolineEthanolPct = Number.parseFloat(el.gasInput.value);
	render(el.gasInput);
});

for (const { key, group } of chipGroups) {
	group.addEventListener("click", (e) => {
		if (!(e.target instanceof Element)) return;
		const chip = e.target.closest<HTMLElement>(".chip");
		if (!chip) return;
		state[key] = Number(chip.dataset.value);
		render();
	});
}

render();
