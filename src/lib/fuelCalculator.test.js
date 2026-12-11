import { describe, expect, it } from 'bun:test';
import { calculateBlend } from './fuelCalculator.js';

describe('calculateBlend', () => {
  it('calcula E85 em 50L com gasolina E30 e etanol 100%', () => {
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

  it('calcula E85 em 50L com gasolina E27 e etanol 100%', () => {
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

  it('retorna 100% gasolina quando o alvo é igual ao teor da gasolina', () => {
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

  it('retorna 100% etanol quando o alvo é E100', () => {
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

  it('retorna erro quando o alvo é menor que o etanol da gasolina', () => {
    const res = calculateBlend({
      totalLiters: 50,
      targetEthanolPct: 20,
      gasolineEthanolPct: 30,
    });

    expect(res.ok).toBe(false);
    if (res.ok) return;

    expect(res.code).toBe('TARGET_BELOW_GASOLINE');
  });

  it('retorna erro para volume inválido', () => {
    const res = calculateBlend({
      totalLiters: 0,
      targetEthanolPct: 85,
      gasolineEthanolPct: 30,
    });

    expect(res.ok).toBe(false);
    if (res.ok) return;

    expect(res.code).toBe('INVALID_VOLUME');
  });
});
