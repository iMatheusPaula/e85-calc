import { MAX_VOLUME_LITERS } from "./fuelCalculator.ts";

export interface AppState {
	totalLiters: number;
	targetEthanolPct: number;
	gasolineEthanolPct: number;
	pumpEthanolPct: number;
}

export type ChipGroupKey = keyof AppState;
export type ViewName = "calc" | "settings";
export type ThemeMode = "light" | "dark";

export const STORAGE_KEY = "e85-calc:v3";
export const THEME_STORAGE_KEY = "e85-calc:theme";

export const DEFAULTS: Readonly<AppState> = {
	totalLiters: 50,
	targetEthanolPct: 85,
	gasolineEthanolPct: 32,
	pumpEthanolPct: 95,
};

export function fmtLiters(value: number): string {
	return value.toLocaleString("pt-BR", {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	});
}

export function fmtPct(value: number): string {
	return value.toLocaleString("pt-BR", {
		minimumFractionDigits: 1,
		maximumFractionDigits: 1,
	});
}

export function isValidVolume(value: unknown): value is number {
	return (
		typeof value === "number" &&
		Number.isFinite(value) &&
		value > 0 &&
		value <= MAX_VOLUME_LITERS
	);
}

export function isValidTargetPct(value: unknown): value is number {
	return (
		typeof value === "number" &&
		Number.isFinite(value) &&
		value >= 0 &&
		value <= 100
	);
}

export function isValidGasolinePct(value: unknown): value is number {
	return (
		typeof value === "number" &&
		Number.isFinite(value) &&
		value >= 0 &&
		value < 100
	);
}

export function isValidPumpEthanolPct(value: unknown): value is number {
	return (
		typeof value === "number" &&
		Number.isFinite(value) &&
		value > 0 &&
		value <= 100
	);
}

export function isChipGroupKey(
	value: string | undefined,
): value is ChipGroupKey {
	return value !== undefined && Object.hasOwn(DEFAULTS, value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null;
}

export function parseSavedState(raw: string | null): AppState {
	if (!raw) return { ...DEFAULTS };

	try {
		const parsed: unknown = JSON.parse(raw);
		if (!isRecord(parsed)) return { ...DEFAULTS };

		const totalLiters = isValidVolume(parsed.totalLiters)
			? parsed.totalLiters
			: DEFAULTS.totalLiters;
		let targetEthanolPct = isValidTargetPct(parsed.targetEthanolPct)
			? parsed.targetEthanolPct
			: DEFAULTS.targetEthanolPct;
		let gasolineEthanolPct = isValidGasolinePct(parsed.gasolineEthanolPct)
			? parsed.gasolineEthanolPct
			: DEFAULTS.gasolineEthanolPct;
		let pumpEthanolPct = isValidPumpEthanolPct(parsed.pumpEthanolPct)
			? parsed.pumpEthanolPct
			: DEFAULTS.pumpEthanolPct;

		if (
			gasolineEthanolPct >= pumpEthanolPct ||
			targetEthanolPct < gasolineEthanolPct ||
			targetEthanolPct > pumpEthanolPct
		) {
			targetEthanolPct = DEFAULTS.targetEthanolPct;
			gasolineEthanolPct = DEFAULTS.gasolineEthanolPct;
			pumpEthanolPct = DEFAULTS.pumpEthanolPct;
		}

		return {
			totalLiters,
			targetEthanolPct,
			gasolineEthanolPct,
			pumpEthanolPct,
		};
	} catch {
		return { ...DEFAULTS };
	}
}

export function computeTargetSliderMin(gasolineEthanolPct: number): number {
	if (!Number.isFinite(gasolineEthanolPct)) return 0;
	return Math.min(99, Math.max(0, Math.ceil(gasolineEthanolPct)));
}

export function computeTargetSliderMax(pumpEthanolPct: number): number {
	if (!Number.isFinite(pumpEthanolPct)) return 100;
	return Math.min(100, Math.max(1, Math.floor(pumpEthanolPct)));
}

export function isDefaultSettings(
	state: Pick<
		AppState,
		"targetEthanolPct" | "gasolineEthanolPct" | "pumpEthanolPct"
	>,
): boolean {
	return (
		state.targetEthanolPct === DEFAULTS.targetEthanolPct &&
		state.gasolineEthanolPct === DEFAULTS.gasolineEthanolPct &&
		state.pumpEthanolPct === DEFAULTS.pumpEthanolPct
	);
}

export function formatBadgeTarget(targetEthanolPct: number): string {
	return isValidTargetPct(targetEthanolPct) ? `E${targetEthanolPct}` : "E—";
}

export function formatHeaderSub(
	gasolineEthanolPct: number,
	pumpEthanolPct: number = DEFAULTS.pumpEthanolPct,
): string {
	const pumpPart = isValidPumpEthanolPct(pumpEthanolPct)
		? `Etanol da bomba: ${pumpEthanolPct}%`
		: "Etanol da bomba: —";
	return isValidGasolinePct(gasolineEthanolPct)
		? `Gasolina E${gasolineEthanolPct} • ${pumpPart}`
		: `Desconta o etanol da gasolina • ${pumpPart}`;
}
