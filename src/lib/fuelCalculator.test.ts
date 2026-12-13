import { describe, expect, it } from "bun:test";
import { calculateBlend } from "./fuelCalculator.ts";

describe("calculateBlend", () => {
	it("calcula E85 em 50L com gasolina E30 e etanol 100%", () => {
		const res = calculateBlend({
			totalLiters: 50,
			targetEthanolPct: 85,
			gasolineEthanolPct: 30,
		});

		expect(res.ok).toBe(true);
		if (!res.ok) return;

		expect(res.ethanolLiters).toBeCloseTo(39.2857, 3);
		expect(res.gasolineLiters).toBeCloseTo(10.7143, 3);
		expect(res.ethanolLiters + res.gasolineLiters).toBeCloseTo(50, 6);
		expect(res.totalPureEthanolLiters).toBeCloseTo(42.5, 6);
		expect(res.resultingEthanolPct).toBeCloseTo(85, 6);
		expect(res.naiveResultingEthanolPct).toBeCloseTo(89.5, 6);
	});

	it("calcula E85 em 50L com gasolina E27 e etanol 100%", () => {
		const res = calculateBlend({
			totalLiters: 50,
			targetEthanolPct: 85,
			gasolineEthanolPct: 27,
		});

		expect(res.ok).toBe(true);
		if (!res.ok) return;

		expect(res.ethanolLiters).toBeCloseTo(39.726, 3);
		expect(res.gasolineLiters).toBeCloseTo(10.274, 3);
		expect(res.resultingEthanolPct).toBeCloseTo(85, 6);
	});

	it("calcula mistura com etanol hidratado de pureza customizada (95.5%)", () => {
		const res = calculateBlend({
			totalLiters: 50,
			targetEthanolPct: 85,
			gasolineEthanolPct: 27,
			pumpEthanolPct: 95.5,
		});

		expect(res.ok).toBe(true);
		if (!res.ok) return;

		expect(res.ethanolLiters + res.gasolineLiters).toBeCloseTo(50, 6);
		expect(res.resultingEthanolPct).toBeCloseTo(85, 6);
	});

	it("retorna 100% gasolina quando o alvo é igual ao teor da gasolina", () => {
		const res = calculateBlend({
			totalLiters: 40,
			targetEthanolPct: 30,
			gasolineEthanolPct: 30,
		});

		expect(res.ok).toBe(true);
		if (!res.ok) return;

		expect(res.ethanolLiters).toBeCloseTo(0, 6);
		expect(res.gasolineLiters).toBeCloseTo(40, 6);
		expect(res.resultingEthanolPct).toBeCloseTo(30, 6);
	});

	it("retorna 100% etanol quando o alvo é E100", () => {
		const res = calculateBlend({
			totalLiters: 40,
			targetEthanolPct: 100,
			gasolineEthanolPct: 30,
		});

		expect(res.ok).toBe(true);
		if (!res.ok) return;

		expect(res.ethanolLiters).toBeCloseTo(40, 6);
		expect(res.gasolineLiters).toBeCloseTo(0, 6);
		expect(res.resultingEthanolPct).toBeCloseTo(100, 6);
	});

	it("retorna erro para volume inválido (zero, negativo, NaN, Infinity)", () => {
		for (const totalLiters of [0, -10, Number.NaN, Number.POSITIVE_INFINITY]) {
			const res = calculateBlend({
				totalLiters,
				targetEthanolPct: 85,
				gasolineEthanolPct: 30,
			});

			expect(res.ok).toBe(false);
			if (res.ok) return;
			expect(res.code).toBe("INVALID_VOLUME");
		}
	});

	it("aceita volume até 200 L e retorna erro acima do limite", () => {
		const okRes = calculateBlend({
			totalLiters: 200,
			targetEthanolPct: 85,
			gasolineEthanolPct: 32,
		});
		expect(okRes.ok).toBe(true);

		for (const totalLiters of [200.5, 9999]) {
			const res = calculateBlend({
				totalLiters,
				targetEthanolPct: 85,
				gasolineEthanolPct: 32,
			});

			expect(res.ok).toBe(false);
			if (res.ok) return;
			expect(res.code).toBe("INVALID_VOLUME");
			expect(res.error).toBe("Informe um volume de até 200 L.");
		}
	});

	it("retorna erro para pureza do etanol da bomba inválida", () => {
		for (const pumpEthanolPct of [
			0,
			-5,
			105,
			Number.NaN,
			Number.POSITIVE_INFINITY,
		]) {
			const res = calculateBlend({
				totalLiters: 50,
				targetEthanolPct: 85,
				gasolineEthanolPct: 30,
				pumpEthanolPct,
			});

			expect(res.ok).toBe(false);
			if (res.ok) return;
			expect(res.code).toBe("INVALID_PUMP_ETHANOL_PCT");
		}
	});

	it("retorna erro para teor de etanol na gasolina inválido", () => {
		const cases = [
			{ gasolineEthanolPct: -1, pumpEthanolPct: 100 },
			{ gasolineEthanolPct: 100, pumpEthanolPct: 100 },
			{ gasolineEthanolPct: 95.4, pumpEthanolPct: 95.4 },
			{ gasolineEthanolPct: Number.NaN, pumpEthanolPct: 100 },
		];

		for (const { gasolineEthanolPct, pumpEthanolPct } of cases) {
			const res = calculateBlend({
				totalLiters: 50,
				targetEthanolPct: 85,
				gasolineEthanolPct,
				pumpEthanolPct,
			});

			expect(res.ok).toBe(false);
			if (res.ok) return;
			expect(res.code).toBe("INVALID_GASOLINE_PCT");
		}
	});

	it("retorna erro para mistura alvo fora da faixa 0..100", () => {
		for (const targetEthanolPct of [-1, 101, Number.NaN]) {
			const res = calculateBlend({
				totalLiters: 50,
				targetEthanolPct,
				gasolineEthanolPct: 30,
			});

			expect(res.ok).toBe(false);
			if (res.ok) return;
			expect(res.code).toBe("INVALID_TARGET_PCT");
		}
	});

	it("retorna erro quando o alvo é menor que o etanol da gasolina", () => {
		const res = calculateBlend({
			totalLiters: 50,
			targetEthanolPct: 20,
			gasolineEthanolPct: 30,
		});

		expect(res.ok).toBe(false);
		if (res.ok) return;

		expect(res.code).toBe("TARGET_BELOW_GASOLINE");
	});

	it("retorna erro quando o alvo supera a pureza do etanol da bomba", () => {
		const res = calculateBlend({
			totalLiters: 50,
			targetEthanolPct: 98,
			gasolineEthanolPct: 30,
			pumpEthanolPct: 95.4,
		});

		expect(res.ok).toBe(false);
		if (res.ok) return;

		expect(res.code).toBe("TARGET_ABOVE_PUMP_ETHANOL");
	});
});
