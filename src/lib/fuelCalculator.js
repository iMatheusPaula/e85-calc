/**
 * Calcula quantos litros de etanol e gasolina abastecer para atingir
 * a mistura alvo (ex: E85), descontando o etanol já presente na gasolina.
 *
 * Fórmula (com etanol da bomba = E_et, padrão 100%):
 *   V_et  = V * (E_alvo - E_gas) / (E_et - E_gas)
 *   V_gas = V - V_et
 *
 * @param {object} input
 * @param {number} input.totalLiters Volume total a abastecer em litros
 * @param {number} input.targetEthanolPct Porcentagem de etanol desejada na mistura final (0 a 100)
 * @param {number} input.gasolineEthanolPct Porcentagem de etanol já presente na gasolina da bomba (0 a 99)
 * @param {number} [input.pumpEthanolPct=100] Pureza do etanol da bomba em %
 */
export function calculateBlend(input) {
  const {
    totalLiters,
    targetEthanolPct,
    gasolineEthanolPct,
    pumpEthanolPct = 100,
  } = input;

  if (!Number.isFinite(totalLiters) || totalLiters <= 0) {
    return {
      ok: false,
      code: 'INVALID_VOLUME',
      error: 'Informe um volume maior que zero.',
    };
  }

  if (
    !Number.isFinite(gasolineEthanolPct) ||
    gasolineEthanolPct < 0 ||
    gasolineEthanolPct >= pumpEthanolPct
  ) {
    return {
      ok: false,
      code: 'INVALID_GASOLINE_PCT',
      error: `O etanol na gasolina deve estar entre 0% e ${pumpEthanolPct - 1}%.`,
    };
  }

  if (
    !Number.isFinite(targetEthanolPct) ||
    targetEthanolPct < 0 ||
    targetEthanolPct > 100
  ) {
    return {
      ok: false,
      code: 'INVALID_TARGET_PCT',
      error: 'A mistura alvo deve estar entre 0% e 100%.',
    };
  }

  if (targetEthanolPct < gasolineEthanolPct) {
    return {
      ok: false,
      code: 'TARGET_BELOW_GASOLINE',
      error: `Não é possível atingir E${targetEthanolPct} usando gasolina com ${gasolineEthanolPct}% de etanol. O mínimo possível é E${gasolineEthanolPct}.`,
    };
  }

  if (targetEthanolPct > pumpEthanolPct) {
    return {
      ok: false,
      code: 'TARGET_ABOVE_PUMP_ETHANOL',
      error: `Não é possível atingir E${targetEthanolPct} com etanol de bomba a ${pumpEthanolPct}%.`,
    };
  }

  const eTarget = targetEthanolPct / 100;
  const eGas = gasolineEthanolPct / 100;
  const ePump = pumpEthanolPct / 100;

  const ethanolLiters = (totalLiters * (eTarget - eGas)) / (ePump - eGas);
  const gasolineLiters = totalLiters - ethanolLiters;

  const ethanolSharePct = (ethanolLiters / totalLiters) * 100;
  const gasolineSharePct = (gasolineLiters / totalLiters) * 100;

  const ethanolFromPumpLiters = ethanolLiters * ePump;
  const ethanolFromGasolineLiters = gasolineLiters * eGas;
  const totalPureEthanolLiters =
    ethanolFromPumpLiters + ethanolFromGasolineLiters;
  const resultingEthanolPct = (totalPureEthanolLiters / totalLiters) * 100;

  // Comparação com o cálculo ingênuo (sem descontar o etanol da gasolina)
  const naiveEthanolLiters = totalLiters * eTarget;
  const naiveGasolineLiters = totalLiters - naiveEthanolLiters;
  const naivePureEthanol =
    naiveEthanolLiters * ePump + naiveGasolineLiters * eGas;
  const naiveResultingEthanolPct = (naivePureEthanol / totalLiters) * 100;

  return {
    ok: true,
    totalLiters,
    ethanolLiters,
    gasolineLiters,
    ethanolSharePct,
    gasolineSharePct,
    ethanolFromPumpLiters,
    ethanolFromGasolineLiters,
    totalPureEthanolLiters,
    resultingEthanolPct,
    naiveResultingEthanolPct,
  };
}
