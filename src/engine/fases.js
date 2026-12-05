// Fases e etapas (R-2.1). Cada fase tem uma ou mais etapas; em cada etapa,
// alguns papéis decidem ao mesmo tempo e o motor resolve tudo junto.
//
//   F1 conjuntura                    — sem decisões (R-4, R-5.1)
//   F2 proposta → [audiência] → deliberação   (R-5.2 a R-5.4)
//   F3 execução                       (R-6)
//   F4 declaração → ações → [resposta aos pedidos] → [responsabilização]   (R-7)
//   F5 sorteio → resposta             (R-8; a crise é sorteada ao entrar na F5)
//   F6 julgamento                     (R-9.2; a apuração R-9.1 roda ao entrar na F6)
//
// Etapas entre colchetes só ocorrem quando necessárias.
import { PARAMETROS } from './parametros.js';
import { registrarNaCopia } from './log.js';
import { verificarDerrotaColetiva, encerrarMandato } from './fimDeJogo.js';
import { resolverConjuntura, resolverProposta, resolverAudiencia, resolverDeliberacao } from './orcamento.js';
import { resolverExecucao } from './execucao.js';
import { resolverDeclaracao, resolverAcoesSeladas, resolverRespostaPedidos, resolverResponsabilizacao } from './controle.js';
import { sortearCriseNaCopia, resolverSorteioCrise, resolverRespostaCrise } from './crises.js';
import { apurarAnoNaCopia, resolverJulgamento } from './apuracao.js';
import { buscarCrise } from './comum.js';

const comPar = (e, papeis) => (e.papeis.PAR ? [...papeis, 'PAR'] : papeis);

export const ETAPAS = Object.freeze({
  F1: [{ id: 'conjuntura', papeis: () => [], resolver: resolverConjuntura }],
  F2: [
    { id: 'proposta', papeis: () => ['EXE', 'SOC'], resolver: resolverProposta },
    { id: 'audiencia', ocorre: (e) => Boolean(e.anoCorrente.audiencia), papeis: () => ['EXE'], resolver: resolverAudiencia },
    { id: 'deliberacao', papeis: () => ['LEG'], resolver: resolverDeliberacao },
  ],
  F3: [{ id: 'execucao', papeis: (e) => comPar(e, ['EXE', 'SOC']), resolver: resolverExecucao }],
  F4: [
    { id: 'declaracao', papeis: () => ['EXE'], resolver: resolverDeclaracao },
    { id: 'acoes', papeis: () => ['CTL', 'SOC'], resolver: resolverAcoesSeladas },
    {
      id: 'resposta_pedidos',
      ocorre: (e) => e.anoCorrente.controle.pedidos.some((p) => p.resposta === null),
      papeis: () => ['EXE'],
      resolver: resolverRespostaPedidos,
    },
    {
      id: 'responsabilizacao',
      ocorre: (e) => e.anoCorrente.controle.revelacoes.length > 0 && !e.anoCorrente.controle.responsabilizacaoFeita,
      papeis: () => ['EXE', 'CTL', 'LEG', 'SOC'],
      resolver: resolverResponsabilizacao,
    },
  ],
  F5: [
    { id: 'sorteio', ocorre: (e) => Boolean(e.anoCorrente.crise), papeis: () => ['ARB', 'SOC'], resolver: resolverSorteioCrise },
    { id: 'resposta', ocorre: (e) => Boolean(e.anoCorrente.crise), papeis: (e, dados) => [buscarCrise(dados, e.anoCorrente.crise.id).papel_atingido], resolver: resolverRespostaCrise },
  ],
  F6: [{ id: 'julgamento', papeis: () => ['LEG'], resolver: resolverJulgamento }],
});

const AO_ENTRAR = {
  F5: sortearCriseNaCopia,
  F6: apurarAnoNaCopia,
};

function definicaoDaEtapa(estado) {
  const def = ETAPAS[estado.fase].find((x) => x.id === estado.etapa);
  if (!def) throw new RangeError(`etapa inválida: ${estado.fase}/${estado.etapa}`);
  return def;
}

/** Fase, etapa e papéis que decidem agora (para o servidor e os bots). */
export function etapaAtual(estado, dados) {
  if (estado.status !== 'em_andamento') return null;
  const def = definicaoDaEtapa(estado);
  return { ano: estado.ano, fase: estado.fase, etapa: estado.etapa, papeis: def.papeis(estado, dados) };
}

function primeiraEtapa(copia, fase, aPartirDe = 0) {
  const lista = ETAPAS[fase];
  for (let i = aPartirDe; i < lista.length; i++) {
    if (!lista[i].ocorre || lista[i].ocorre(copia)) return lista[i].id;
  }
  return null;
}

/**
 * Resolve a etapa atual com as decisões dos papéis e avança para a próxima
 * (ou para a próxima fase, ou o próximo ano). Papéis sem decisão recebem a opção padrão.
 * `explicacoes` ({ papel: frase }) registra a justificativa de cada bot (R-11.3).
 * Devolve { estado, eventos } com os eventos novos do log.
 */
export function resolverEtapa(estado, dados, decisoes = {}, explicacoes = {}) {
  if (estado.status !== 'em_andamento') throw new RangeError('partida não está em andamento');
  const def = definicaoDaEtapa(estado);
  const permitidos = def.papeis(estado, dados);
  for (const papel of Object.keys(decisoes)) {
    if (!permitidos.includes(papel)) throw new RangeError(`${papel} não decide na etapa ${estado.fase}/${estado.etapa}`);
  }
  const tamanhoAntes = estado.log.length;

  for (const papel of Object.keys(explicacoes)) {
    if (!permitidos.includes(papel)) throw new RangeError(`${papel} não decide na etapa ${estado.fase}/${estado.etapa}`);
  }

  let copia = structuredClone(estado);
  for (const [papel, frase] of Object.entries(explicacoes)) {
    registrarNaCopia(copia, 'explicacao_bot', { papel, etapa: estado.etapa, frase }, [papel]);
  }
  def.resolver(copia, dados, decisoes);
  registrarNaCopia(copia, 'etapa_resolvida', { fase: estado.fase, etapa: estado.etapa, decisoes, explicacoes }, ['ARB']);
  copia = verificarDerrotaColetiva(copia);

  if (copia.status === 'em_andamento') {
    const indice = ETAPAS[copia.fase].findIndex((x) => x.id === copia.etapa);
    const proxima = primeiraEtapa(copia, copia.fase, indice + 1);
    copia = proxima ? { ...copia, etapa: proxima } : encerrarFase(copia, dados);
  }
  return { estado: copia, eventos: copia.log.slice(tamanhoAntes) };
}

function encerrarFase(copia, dados) {
  registrarNaCopia(copia, 'fase_resolvida', { fase: copia.fase, nome: PARAMETROS.NOMES_FASES[copia.fase] });
  const indice = PARAMETROS.FASES.indexOf(copia.fase);
  if (indice === PARAMETROS.FASES.length - 1) {
    if (copia.ano >= dados.cenario.anos) return encerrarMandato(copia, dados.cenario);
    copia.ano += 1;
    copia.fase = PARAMETROS.FASES[0];
    copia.etapa = primeiraEtapa(copia, copia.fase);
    registrarNaCopia(copia, 'ano_iniciado', { ano: copia.ano });
    return copia;
  }
  copia.fase = PARAMETROS.FASES[indice + 1];
  AO_ENTRAR[copia.fase]?.(copia, dados);
  const verificado = verificarDerrotaColetiva(copia);
  if (verificado.status !== 'em_andamento') return verificado;
  // Se nenhuma etapa da fase ocorrer (ex.: catálogo de crises esgotado), a fase se encerra sozinha.
  const etapa = primeiraEtapa(copia, copia.fase);
  if (!etapa) return encerrarFase(copia, dados);
  copia.etapa = etapa;
  return copia;
}

/**
 * Conveniência: resolve todas as etapas da fase atual.
 * `decisoesPorEtapa` é { idDaEtapa: decisoes } ou uma função (estado) => decisoes.
 */
export function avancarFase(estado, dados, decisoesPorEtapa = {}) {
  const { fase, ano } = estado;
  let atual = estado;
  const eventos = [];
  do {
    const decisoes = typeof decisoesPorEtapa === 'function'
      ? decisoesPorEtapa(atual)
      : decisoesPorEtapa[atual.etapa] ?? {};
    const r = resolverEtapa(atual, dados, decisoes);
    atual = r.estado;
    eventos.push(...r.eventos);
  } while (atual.status === 'em_andamento' && atual.fase === fase && atual.ano === ano);
  return { estado: atual, eventos };
}
