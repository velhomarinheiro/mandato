// Indicadores observados (R-3.3) e gaming (R-3.4).
import { PARAMETROS } from './parametros.js';
import { inteiro } from './rng.js';
import { limitarTrilha } from './trilhas.js';

/** R-3.3: margem de erro M do ano. */
export function margemDeErro(investiuEmMedicao) {
  return investiuEmMedicao ? PARAMETROS.MARGEM_ERRO_COM_MEDICAO : PARAMETROS.MARGEM_ERRO_PADRAO;
}

/**
 * R-3.4: bônus de gaming no indicador, conforme perfil oculto e regime de metas.
 * `incentivo`: soma do campo incentivo_gaming das cartas executadas na área no ano;
 * aumenta o bônus de qualquer perfil exceto `santo`, até BONUS_GAMING_MAX.
 */
export function bonusGaming(perfil, regime, incentivo = 0) {
  if (!PARAMETROS.REGIMES_COM_GAMING.includes(regime)) return 0;
  const base = PARAMETROS.BONUS_GAMING[perfil] ?? 0;
  if (perfil === 'santo') return base;
  return Math.min(PARAMETROS.BONUS_GAMING_MAX, base + incentivo);
}

/** R-3.4: incentivo a gaming na área no ano, vindo das cartas executadas (campo incentivo_gaming). */
export function incentivoGamingNaArea(programas, cartas, area, ano) {
  return programas
    .filter((p) => p.area === area && p.ano === ano)
    .reduce((s, p) => s + (cartas.find((c) => c.id === p.carta)?.incentivo_gaming ?? 0), 0);
}

/**
 * R-3.3 e R-3.4: indicador observado = valor real + ruído(−M..+M) + bônus de gaming,
 * arredondado e limitado a 0..10. Devolve { valor, rng }.
 */
export function indicadorObservado(rng, { valorReal, margem, bonus = 0 }) {
  const ruido = inteiro(rng, -margem, margem);
  return { valor: limitarTrilha(Math.round(valorReal + ruido.valor + bonus)), rng: ruido.rng };
}

/** R-3.3: calcula os indicadores de todas as áreas, na ordem das áreas. Devolve { indicadores, rng }. */
export function calcularIndicadores(rng, valores, areas, { margem, bonusPorArea = {} }) {
  let r = rng;
  const indicadores = {};
  for (const area of areas) {
    const obs = indicadorObservado(r, { valorReal: valores[area], margem, bonus: bonusPorArea[area] ?? 0 });
    indicadores[area] = obs.valor;
    r = obs.rng;
  }
  return { indicadores, rng: r };
}
