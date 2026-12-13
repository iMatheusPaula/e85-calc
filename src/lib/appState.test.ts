import { describe, expect, it } from "bun:test";
import {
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
} from "./appState.ts";

describe("parseSavedState", () => {
	it("retorna DEFAULTS para null, JSON inválido ou não-objeto", () => {
		expect(parseSavedState(null)).toEqual(DEFAULTS);
		expect(parseSavedState("{invalido")).toEqual(DEFAULTS);
		expect(parseSavedState("null")).toEqual(DEFAULTS);
		expect(parseSavedState("123")).toEqual(DEFAULTS);
	});

	it("carrega estado válido salvo com compatibilidade para pumpEthanolPct omitido", () => {
		const rawWithoutPump = JSON.stringify({
			totalLiters: 42.5,
			targetEthanolPct: 75,
			gasolineEthanolPct: 27,
		});
		expect(parseSavedState(rawWithoutPump)).toEqual({
			totalLiters: 42.5,
			targetEthanolPct: 75,
			gasolineEthanolPct: 27,
			pumpEthanolPct: DEFAULTS.pumpEthanolPct,
		});

		const rawWithPump = JSON.stringify({
			totalLiters: 42.5,
			targetEthanolPct: 75,
			gasolineEthanolPct: 27,
			pumpEthanolPct: 100,
		});
		expect(parseSavedState(rawWithPump)).toEqual({
			totalLiters: 42.5,
			targetEthanolPct: 75,
			gasolineEthanolPct: 27,
			pumpEthanolPct: 100,
		});
	});

	it("faz fallback por campo para valores inválidos ou fora de faixa", () => {
		const raw = JSON.stringify({
			totalLiters: 500,
			targetEthanolPct: 150,
			gasolineEthanolPct: 100,
			pumpEthanolPct: 0,
		});
		expect(parseSavedState(raw)).toEqual(DEFAULTS);
	});

	it("restaura parâmetros de mistura para DEFAULTS se houver conflito entre alvo, gasolina e bomba", () => {
		const belowGas = JSON.stringify({
			totalLiters: 35,
			targetEthanolPct: 20,
			gasolineEthanolPct: 30,
			pumpEthanolPct: 95,
		});
		expect(parseSavedState(belowGas)).toEqual({
			totalLiters: 35,
			targetEthanolPct: DEFAULTS.targetEthanolPct,
			gasolineEthanolPct: DEFAULTS.gasolineEthanolPct,
			pumpEthanolPct: DEFAULTS.pumpEthanolPct,
		});

		const abovePump = JSON.stringify({
			totalLiters: 35,
			targetEthanolPct: 98,
			gasolineEthanolPct: 32,
			pumpEthanolPct: 95,
		});
		expect(parseSavedState(abovePump)).toEqual({
			totalLiters: 35,
			targetEthanolPct: DEFAULTS.targetEthanolPct,
			gasolineEthanolPct: DEFAULTS.gasolineEthanolPct,
			pumpEthanolPct: DEFAULTS.pumpEthanolPct,
		});
	});
});

describe("isChipGroupKey", () => {
	it("aceita apenas chaves próprias de AppState", () => {
		expect(isChipGroupKey("totalLiters")).toBe(true);
		expect(isChipGroupKey("targetEthanolPct")).toBe(true);
		expect(isChipGroupKey("gasolineEthanolPct")).toBe(true);
		expect(isChipGroupKey("pumpEthanolPct")).toBe(true);
		expect(isChipGroupKey(undefined)).toBe(false);
		expect(isChipGroupKey("foo")).toBe(false);
		expect(isChipGroupKey("toString")).toBe(false);
	});
});

describe("computeTargetSliderMin / Max", () => {
	it("arredonda para cima mantendo base inteira e respeita limites 0..99", () => {
		expect(computeTargetSliderMin(32)).toBe(32);
		expect(computeTargetSliderMin(32.5)).toBe(33);
		expect(computeTargetSliderMin(-5)).toBe(0);
		expect(computeTargetSliderMin(120)).toBe(99);
		expect(computeTargetSliderMin(Number.NaN)).toBe(0);
	});

	it("arredonda para baixo mantendo teto inteiro e respeita limites 1..100", () => {
		expect(computeTargetSliderMax(95)).toBe(95);
		expect(computeTargetSliderMax(95.8)).toBe(95);
		expect(computeTargetSliderMax(100)).toBe(100);
		expect(computeTargetSliderMax(0)).toBe(1);
		expect(computeTargetSliderMax(Number.NaN)).toBe(100);
	});
});

describe("isDefaultSettings", () => {
	it("identifica corretamente quando as configurações estão no padrão", () => {
		expect(isDefaultSettings(DEFAULTS)).toBe(true);
		expect(
			isDefaultSettings({
				targetEthanolPct: 85,
				gasolineEthanolPct: 32,
				pumpEthanolPct: 100,
			}),
		).toBe(false);
	});
});

describe("formatters", () => {
	it("formata badge e subtítulo do cabeçalho apenas com valores válidos", () => {
		expect(formatBadgeTarget(85)).toBe("E85");
		expect(formatBadgeTarget(-10)).toBe("E—");
		expect(formatBadgeTarget(Number.NaN)).toBe("E—");

		expect(formatHeaderSub(32, 95)).toBe("Gasolina E32 • Etanol da bomba: 95%");
		expect(formatHeaderSub(32, 100)).toBe(
			"Gasolina E32 • Etanol da bomba: 100%",
		);
		expect(formatHeaderSub(120, 95)).toBe(
			"Desconta o etanol da gasolina • Etanol da bomba: 95%",
		);
		expect(formatHeaderSub(Number.NaN, 0)).toBe(
			"Desconta o etanol da gasolina • Etanol da bomba: —",
		);
	});

	it("formata litros e porcentagens em pt-BR", () => {
		expect(fmtLiters(12.5)).toBe("12,50");
		expect(fmtPct(85)).toBe("85,0");
	});
});
