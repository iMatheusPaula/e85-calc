import {
	type AppState,
	type ChipGroupKey,
	computeTargetSliderMax,
	computeTargetSliderMin,
	DEFAULTS,
	fmtLiters,
	fmtPct,
	formatBadgeTarget,
	formatHeaderSub,
	isChipGroupKey,
	isDefaultSettings,
	parseSavedState,
	STORAGE_KEY,
	THEME_STORAGE_KEY,
	type ThemeMode,
	type ViewName,
} from "./lib/appState.ts";
import { type BlendErrorCode, calculateBlend } from "./lib/fuelCalculator.ts";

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

function loadSavedTheme(): ThemeMode | null {
	try {
		const raw = localStorage.getItem(THEME_STORAGE_KEY);
		return raw === "light" || raw === "dark" ? raw : null;
	} catch {
		return null;
	}
}

function saveTheme(theme: ThemeMode): void {
	try {
		localStorage.setItem(THEME_STORAGE_KEY, theme);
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
	metaThemeColor: getEl("meta-theme-color", HTMLMetaElement),
	viewCalc: getEl("view-calc", HTMLElement),
	viewSettings: getEl("view-settings", HTMLElement),
	openSettingsBtn: getEl("open-settings-btn", HTMLButtonElement),
	closeSettingsBtn: getEl("close-settings-btn", HTMLButtonElement),
	resetSettingsBtn: getEl("reset-settings-btn", HTMLButtonElement),
	themeToggleBtn: getEl("theme-toggle-btn", HTMLButtonElement),
	settingsThemeToggleBtn: getEl("settings-theme-toggle-btn", HTMLButtonElement),
	headerSub: getEl("header-sub", HTMLElement),
	badgeTarget: getEl("badge-target", HTMLButtonElement),
	liveSummary: getEl("live-summary", HTMLElement),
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
	volumeInputWrapper: getEl("volume-input-wrapper", HTMLElement),
	volumeSlider: getEl("volume-slider", HTMLInputElement),
	targetInput: getEl("target-input", HTMLInputElement),
	targetInputWrapper: getEl("target-input-wrapper", HTMLElement),
	targetSlider: getEl("target-slider", HTMLInputElement),
	gasInput: getEl("gas-input", HTMLInputElement),
	gasInputWrapper: getEl("gas-input-wrapper", HTMLElement),
	pumpInput: getEl("pump-input", HTMLInputElement),
	pumpInputWrapper: getEl("pump-input-wrapper", HTMLElement),
	proofCard: getEl("proof-card", HTMLElement),
	proofPumpLabel: getEl("proof-pump-label", HTMLElement),
	proofPump: getEl("proof-pump", HTMLElement),
	proofGasLabel: getEl("proof-gas-label", HTMLElement),
	proofGas: getEl("proof-gas", HTMLElement),
	proofTotalLabel: getEl("proof-total-label", HTMLElement),
	proofTotal: getEl("proof-total", HTMLElement),
	naiveNote: getEl("naive-note", HTMLElement),
};

const themeMedia = window.matchMedia("(prefers-color-scheme: light)");

function getEffectiveTheme(): ThemeMode {
	const explicit = document.documentElement.dataset.theme;
	if (explicit === "light" || explicit === "dark") {
		return explicit;
	}
	return themeMedia.matches ? "light" : "dark";
}

function syncThemeUI(): void {
	const theme = getEffectiveTheme();
	const isLight = theme === "light";
	const nextLabel = isLight ? "Ativar modo escuro" : "Ativar modo claro";

	el.metaThemeColor.content = isLight ? "#eef1f4" : "#101214";

	for (const btn of [el.themeToggleBtn, el.settingsThemeToggleBtn]) {
		btn.setAttribute("aria-label", nextLabel);
		btn.setAttribute("title", nextLabel);
		const sun = btn.querySelector(".icon-sun");
		const moon = btn.querySelector(".icon-moon");
		if (sun) sun.toggleAttribute("hidden", isLight);
		if (moon) moon.toggleAttribute("hidden", !isLight);
	}
}

function toggleTheme(): void {
	const next: ThemeMode = getEffectiveTheme() === "light" ? "dark" : "light";
	document.documentElement.dataset.theme = next;
	saveTheme(next);
	syncThemeUI();
}

const savedTheme = loadSavedTheme();
if (savedTheme) {
	document.documentElement.dataset.theme = savedTheme;
}
syncThemeUI();
themeMedia.addEventListener("change", syncThemeUI);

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

const inputFields = [
	{ input: el.volumeInput, wrapper: el.volumeInputWrapper },
	{ input: el.targetInput, wrapper: el.targetInputWrapper },
	{ input: el.gasInput, wrapper: el.gasInputWrapper },
	{ input: el.pumpInput, wrapper: el.pumpInputWrapper },
] as const;

function clearFieldErrors(): void {
	for (const { input, wrapper } of inputFields) {
		input.removeAttribute("aria-invalid");
		wrapper.classList.remove("has-error");
	}
}

function markFieldError(code: BlendErrorCode): void {
	clearFieldErrors();
	switch (code) {
		case "INVALID_VOLUME":
			el.volumeInput.setAttribute("aria-invalid", "true");
			el.volumeInputWrapper.classList.add("has-error");
			break;
		case "INVALID_PUMP_ETHANOL_PCT":
			el.pumpInput.setAttribute("aria-invalid", "true");
			el.pumpInputWrapper.classList.add("has-error");
			break;
		case "INVALID_GASOLINE_PCT":
			el.gasInput.setAttribute("aria-invalid", "true");
			el.gasInputWrapper.classList.add("has-error");
			break;
		case "INVALID_TARGET_PCT":
		case "TARGET_BELOW_GASOLINE":
		case "TARGET_ABOVE_PUMP_ETHANOL":
			el.targetInput.setAttribute("aria-invalid", "true");
			el.targetInputWrapper.classList.add("has-error");
			break;
	}
}

function render(skipInput?: HTMLInputElement): void {
	const { totalLiters, targetEthanolPct, gasolineEthanolPct, pumpEthanolPct } =
		state;

	// Header
	el.badgeTarget.textContent = formatBadgeTarget(targetEthanolPct);
	el.headerSub.textContent = formatHeaderSub(
		gasolineEthanolPct,
		pumpEthanolPct,
	);

	// Inputs & sliders
	syncInput(el.volumeInput, totalLiters, skipInput);
	el.volumeSlider.value = String(
		Number.isFinite(totalLiters) ? Math.min(100, Math.max(5, totalLiters)) : 50,
	);

	syncInput(el.targetInput, targetEthanolPct, skipInput);
	const sliderMin = computeTargetSliderMin(gasolineEthanolPct);
	const sliderMax = Math.max(sliderMin, computeTargetSliderMax(pumpEthanolPct));
	el.targetSlider.min = String(sliderMin);
	el.targetSlider.max = String(sliderMax);
	el.targetSlider.value = String(
		Number.isFinite(targetEthanolPct)
			? Math.min(sliderMax, Math.max(sliderMin, targetEthanolPct))
			: DEFAULTS.targetEthanolPct,
	);

	syncInput(el.gasInput, gasolineEthanolPct, skipInput);
	syncInput(el.pumpInput, pumpEthanolPct, skipInput);

	el.resetSettingsBtn.disabled = isDefaultSettings(state);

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
		pumpEthanolPct,
	});

	if (result.ok) {
		saveState(state);
		clearFieldErrors();

		el.resultOk.hidden = false;
		el.resultError.hidden = true;
		el.settingsError.hidden = true;
		el.proofCard.hidden = false;

		const ethLitersStr = fmtLiters(result.ethanolLiters);
		const gasLitersStr = fmtLiters(result.gasolineLiters);

		el.ethanolShare.textContent = `${fmtPct(result.ethanolSharePct)}%`;
		el.ethanolLiters.textContent = ethLitersStr;
		el.gasolineShare.textContent = `${fmtPct(result.gasolineSharePct)}%`;
		el.gasolineLiters.textContent = gasLitersStr;
		el.gasolineSublabel.textContent = `gasolina E${gasolineEthanolPct}`;
		el.liveSummary.textContent = `Etanol: ${ethLitersStr} L. Gasolina: ${gasLitersStr} L.`;

		el.ratioEthanol.style.width = `${result.ethanolSharePct}%`;
		el.ratioGasoline.style.width = `${result.gasolineSharePct}%`;

		// Prova real
		el.proofPumpLabel.textContent =
			pumpEthanolPct === 100
				? "Etanol da bomba (100%)"
				: `Etanol da bomba (${pumpEthanolPct}% de ${ethLitersStr} L)`;
		el.proofPump.textContent = `${fmtLiters(result.ethanolFromPumpLiters)} L`;
		el.proofGasLabel.textContent = `Etanol vindo da gasolina (${gasolineEthanolPct}% de ${gasLitersStr} L)`;
		el.proofGas.textContent = `${fmtLiters(result.ethanolFromGasolineLiters)} L`;
		el.proofTotalLabel.textContent = `Total de etanol (${fmtPct(result.resultingEthanolPct)}% de ${fmtLiters(result.totalLiters)} L)`;
		el.proofTotal.textContent = `${fmtLiters(result.totalPureEthanolLiters)} L`;

		const showNaive =
			gasolineEthanolPct !== 0 &&
			Math.abs(result.naiveResultingEthanolPct - result.resultingEthanolPct) >
				0.05;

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
		markFieldError(result.code);

		el.resultOk.hidden = true;
		el.resultError.hidden = false;
		el.resultError.textContent = result.error;
		el.liveSummary.textContent = result.error;
		el.proofCard.hidden = true;

		const settingsCheck =
			result.code === "INVALID_VOLUME"
				? calculateBlend({
						totalLiters: DEFAULTS.totalLiters,
						targetEthanolPct,
						gasolineEthanolPct,
						pumpEthanolPct,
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

// Navegação e tema
el.themeToggleBtn.addEventListener("click", toggleTheme);
el.settingsThemeToggleBtn.addEventListener("click", toggleTheme);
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
	state.pumpEthanolPct = DEFAULTS.pumpEthanolPct;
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

el.pumpInput.addEventListener("input", () => {
	state.pumpEthanolPct = Number.parseFloat(el.pumpInput.value);
	render(el.pumpInput);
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
