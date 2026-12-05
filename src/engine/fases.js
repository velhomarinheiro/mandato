// Avanço de fases e anos (R-2.1). No Marco 1 cada fase só registra um evento;
// as regras de cada fase entram no Marco 2.
import { PARAMETROS } from './parametros.js';
import { registrarNaCopia } from './log.js';
import { renovarRecursos } from './recursos.js';
import { verificarDerrotaColetiva, encerrarMandato } from './fimDeJogo.js';

/** F1 Conjuntura: renova os recursos do ano (R-4). */
function resolverF1(estado, cenario) {
  const novo = renovarRecursos(estado, cenario);
  registrarNaCopia(novo, 'recursos_renovados', { recursos: novo.recursos }, ['ARB']);
  return novo;
}

const RESOLUCOES = {
  F1: resolverF1,
  F2: (e) => e,
  F3: (e) => e,
  F4: (e) => e,
  F5: (e) => e,
  F6: (e) => e,
};

/**
 * R-2.1: resolve a fase atual e passa para a próxima (F6 → F1 do ano seguinte).
 * Na F6 do último ano, encerra o mandato (R-9.4). Após cada fase verifica R-9.3.
 * Devolve { estado, eventos } com os eventos novos do log.
 */
export function avancarFase(estado, cenario) {
  if (estado.status !== 'em_andamento') throw new RangeError('partida não está em andamento');
  const tamanhoAntes = estado.log.length;

  let novo = RESOLUCOES[estado.fase](structuredClone(estado), cenario);
  registrarNaCopia(novo, 'fase_resolvida', { fase: novo.fase, nome: PARAMETROS.NOMES_FASES[novo.fase] });

  novo = verificarDerrotaColetiva(novo);
  if (novo.status === 'em_andamento') novo = proximaFase(novo, cenario);

  return { estado: novo, eventos: novo.log.slice(tamanhoAntes) };
}

function proximaFase(estado, cenario) {
  const indice = PARAMETROS.FASES.indexOf(estado.fase);
  if (indice < PARAMETROS.FASES.length - 1) {
    return { ...estado, fase: PARAMETROS.FASES[indice + 1] };
  }
  if (estado.ano >= cenario.anos) return encerrarMandato(estado, cenario);
  const novo = { ...estado, ano: estado.ano + 1, fase: PARAMETROS.FASES[0] };
  registrarNaCopia(novo, 'ano_iniciado', { ano: novo.ano });
  return novo;
}
