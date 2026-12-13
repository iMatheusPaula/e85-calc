export interface AppState {
	totalLiters: number;
	targetEthanolPct: number;
	gasolineEthanolPct: number;
}

export type ChipGroupKey = keyof AppState;
export type ViewName = "calc" | "settings";

export const STORAGE_KEY = "e85-calc:v3";

export const DEFAULTS: Readonly<AppState> = {
	totalLiters: 50,
	targetEthanolPct: 85,
	gasolineEthanolPct: 32,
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
	return typeof value === "number" && Number.isFinite(value) && value > 0;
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

		if (targetEthanolPct < gasolineEthanolPct) {
			targetEthanolPct = DEFAULTS.targetEthanolPct;
			gasolineEthanolPct = DEFAULTS.gasolineEthanolPct;
		}

		return {
			totalLiters,
			targetEthanolPct,
			gasolineEthanolPct,
		};
	} catch {
		return { ...DEFAULTS };
	}
}

export function computeTargetSliderMin(gasolineEthanolPct: number): number {
	if (!Number.isFinite(gasolineEthanolPct)) return 0;
	return Math.min(99, Math.max(0, Math.ceil(gasolineEthanolPct)));
}

export function formatBadgeTarget(targetEthanolPct: number): string {
	return isValidTargetPct(targetEthanolPct) ? `E${targetEthanolPct}` : "E—";
}

export function formatHeaderSub(gasolineEthanolPct: number): string {
	return isValidGasolinePct(gasolineEthanolPct)
		? `Gasolina E${gasolineEthanolPct} • Etanol da bomba: 100%`
		: "Desconta o etanol da gasolina • Etanol da bomba: 100%";
}
