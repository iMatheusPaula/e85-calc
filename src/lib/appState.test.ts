import { describe, expect, it } from "bun:test";
import {
	computeTargetSliderMin,
	DEFAULTS,
	fmtLiters,
	fmtPct,
	formatBadgeTarget,
	formatHeaderSub,
	isChipGroupKey,
	parseSavedState,
} from "./appState.ts";

describe("parseSavedState", () => {
	it("retorna DEFAULTS para null, JSON inválido ou não-objeto", () => {
		expect(parseSavedState(null)).toEqual(DEFAULTS);
		expect(parseSavedState("{invalido")).toEqual(DEFAULTS);
		expect(parseSavedState("null")).toEqual(DEFAULTS);
		expect(parseSavedState("123")).toEqual(DEFAULTS);
	});

	it("carrega estado válido salvo", () => {
		const raw = JSON.stringify({
			totalLiters: 42.5,
			targetEthanolPct: 75,
			gasolineEthanolPct: 27,
		});
		expect(parseSavedState(raw)).toEqual({
			totalLiters: 42.5,
			targetEthanolPct: 75,
			gasolineEthanolPct: 27,
		});
	});

	it("faz fallback por campo para valores inválidos ou fora de faixa", () => {
		const raw = JSON.stringify({
			totalLiters: -5,
			targetEthanolPct: 150,
			gasolineEthanolPct: 100,
		});
		expect(parseSavedState(raw)).toEqual(DEFAULTS);
	});

	it("restaura alvo e gasolina para DEFAULTS se targetEthanolPct < gasolineEthanolPct", () => {
		const raw = JSON.stringify({
			totalLiters: 35,
			targetEthanolPct: 20,
			gasolineEthanolPct: 30,
		});
		expect(parseSavedState(raw)).toEqual({
			totalLiters: 35,
			targetEthanolPct: DEFAULTS.targetEthanolPct,
			gasolineEthanolPct: DEFAULTS.gasolineEthanolPct,
		});
	});
});

describe("isChipGroupKey", () => {
	it("aceita apenas chaves próprias de AppState", () => {
		expect(isChipGroupKey("totalLiters")).toBe(true);
		expect(isChipGroupKey("targetEthanolPct")).toBe(true);
		expect(isChipGroupKey("gasolineEthanolPct")).toBe(true);
		expect(isChipGroupKey(undefined)).toBe(false);
		expect(isChipGroupKey("foo")).toBe(false);
		expect(isChipGroupKey("toString")).toBe(false);
	});
});

describe("computeTargetSliderMin", () => {
	it("arredonda para cima mantendo base inteira e respeita limites 0..99", () => {
		expect(computeTargetSliderMin(32)).toBe(32);
		expect(computeTargetSliderMin(32.5)).toBe(33);
		expect(computeTargetSliderMin(-5)).toBe(0);
		expect(computeTargetSliderMin(120)).toBe(99);
		expect(computeTargetSliderMin(Number.NaN)).toBe(0);
	});
});

describe("formatters", () => {
	it("formata badge e subtítulo do cabeçalho apenas com valores válidos", () => {
		expect(formatBadgeTarget(85)).toBe("E85");
		expect(formatBadgeTarget(-10)).toBe("E—");
		expect(formatBadgeTarget(Number.NaN)).toBe("E—");

		expect(formatHeaderSub(32)).toBe("Gasolina E32 • Etanol da bomba: 100%");
		expect(formatHeaderSub(120)).toBe(
			"Desconta o etanol da gasolina • Etanol da bomba: 100%",
		);
		expect(formatHeaderSub(Number.NaN)).toBe(
			"Desconta o etanol da gasolina • Etanol da bomba: 100%",
		);
	});

	it("formata litros e porcentagens em pt-BR", () => {
		expect(fmtLiters(12.5)).toBe("12,50");
		expect(fmtPct(85)).toBe("85,0");
	});
});
