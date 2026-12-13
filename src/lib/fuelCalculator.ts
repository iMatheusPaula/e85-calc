export const MAX_VOLUME_LITERS = 200;

export interface BlendInput {
	/** Volume total a abastecer em litros */
	totalLiters: number;
	/** Porcentagem de etanol desejada na mistura final (0 a 100) */
	targetEthanolPct: number;
	/** Porcentagem de etanol já presente na gasolina da bomba (0 a 99) */
	gasolineEthanolPct: number;
	/** Pureza do etanol da bomba em % (padrão 100) */
	pumpEthanolPct?: number;
}

export type BlendErrorCode =
	| "INVALID_VOLUME"
	| "INVALID_PUMP_ETHANOL_PCT"
	| "INVALID_GASOLINE_PCT"
	| "INVALID_TARGET_PCT"
	| "TARGET_BELOW_GASOLINE"
	| "TARGET_ABOVE_PUMP_ETHANOL";

export interface BlendError {
	ok: false;
	code: BlendErrorCode;
	error: string;
}

export interface BlendSuccess {
	ok: true;
	totalLiters: number;
	ethanolLiters: number;
	gasolineLiters: number;
	ethanolSharePct: number;
	gasolineSharePct: number;
	ethanolFromPumpLiters: number;
	ethanolFromGasolineLiters: number;
	totalPureEthanolLiters: number;
	resultingEthanolPct: number;
	naiveResultingEthanolPct: number;
}

export type BlendResult = BlendSuccess | BlendError;

/**
 * Calcula quantos litros de etanol e gasolina abastecer para atingir
 * a mistura alvo (ex: E85), descontando o etanol já presente na gasolina.
 *
 * Fórmula (com etanol da bomba = E_et, padrão 100%):
 *   V_et  = V * (E_alvo - E_gas) / (E_et - E_gas)
 *   V_gas = V - V_et
 */
export function calculateBlend(input: BlendInput): BlendResult {
	const {
		totalLiters,
		targetEthanolPct,
		gasolineEthanolPct,
		pumpEthanolPct = 100,
	} = input;

	if (!Number.isFinite(totalLiters) || totalLiters <= 0) {
		return {
			ok: false,
			code: "INVALID_VOLUME",
			error: "Informe um volume maior que zero.",
		};
	}

	if (totalLiters > MAX_VOLUME_LITERS) {
		return {
			ok: false,
			code: "INVALID_VOLUME",
			error: `Informe um volume de até ${MAX_VOLUME_LITERS} L.`,
		};
	}

	if (
		!Number.isFinite(pumpEthanolPct) ||
		pumpEthanolPct <= 0 ||
		pumpEthanolPct > 100
	) {
		return {
			ok: false,
			code: "INVALID_PUMP_ETHANOL_PCT",
			error:
				"A pureza do etanol da bomba deve ser maior que 0% e de no máximo 100%.",
		};
	}

	if (
		!Number.isFinite(gasolineEthanolPct) ||
		gasolineEthanolPct < 0 ||
		gasolineEthanolPct >= pumpEthanolPct
	) {
		return {
			ok: false,
			code: "INVALID_GASOLINE_PCT",
			error: `O etanol na gasolina deve ficar entre 0% e menos de ${pumpEthanolPct}%.`,
		};
	}

	if (
		!Number.isFinite(targetEthanolPct) ||
		targetEthanolPct < 0 ||
		targetEthanolPct > 100
	) {
		return {
			ok: false,
			code: "INVALID_TARGET_PCT",
			error: "A mistura alvo deve estar entre 0% e 100%.",
		};
	}

	if (targetEthanolPct < gasolineEthanolPct) {
		return {
			ok: false,
			code: "TARGET_BELOW_GASOLINE",
			error: `Não é possível atingir E${targetEthanolPct} usando gasolina com ${gasolineEthanolPct}% de etanol. O mínimo possível é E${gasolineEthanolPct}.`,
		};
	}

	if (targetEthanolPct > pumpEthanolPct) {
		return {
			ok: false,
			code: "TARGET_ABOVE_PUMP_ETHANOL",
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
