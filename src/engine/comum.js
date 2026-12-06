// Utilidades internas do motor. As funções que terminam em "NaCopia" alteram
// a cópia de estado que a função pública do motor criou; nunca recebem o estado original.
import { PARAMETROS } from './parametros.js';

/** Faz um sorteio com o rng da cópia, atualiza o rng e devolve só o valor. */
export function sortearNaCopia(copia, fn, ...args) {
  const r = fn(copia.rng, ...args);
  copia.rng = r.rng;
  return r.valor;
}

export function buscarCarta(dados, id) {
  const carta = dados.cartas.find((c) => c.id === id);
  if (!carta) throw new RangeError(`carta desconhecida: ${id}`);
  return carta;
}

export function buscarCrise(dados, id) {
  const crise = dados.crises.find((c) => c.id === id);
  if (!crise) throw new RangeError(`crise desconhecida: ${id}`);
  return crise;
}

export function buscarPrograma(copia, id) {
  const programa = copia.programas.find((p) => p.id === id);
  if (!programa) throw new RangeError(`programa desconhecido: ${id}`);
  return programa;
}

export function programasDoAno(estado, ano = estado.ano) {
  return estado.programas.filter((p) => p.ano === ano);
}

export function exigirInteiroNaoNegativo(valor, nome) {
  if (!Number.isInteger(valor) || valor < 0) throw new RangeError(`${nome} deve ser inteiro não negativo: ${valor}`);
}

export function exigirLista(valor, nome) {
  if (valor === undefined) return [];
  if (!Array.isArray(valor)) throw new RangeError(`${nome} deve ser uma lista`);
  return valor;
}

/** R-4.1: no máximo 3 ações por papel em cada fase. */
export function verificarLimiteDeAcoes(copia, papel, novas) {
  const usadas = copia.anoCorrente.acoes[copia.fase]?.[papel] ?? 0;
  if (usadas + novas > PARAMETROS.PONTOS_ACAO_POR_FASE) {
    throw new RangeError(`${papel} excede ${PARAMETROS.PONTOS_ACAO_POR_FASE} ações na fase ${copia.fase} (R-4.1)`);
  }
}

export function registrarAcoesNaCopia(copia, papel, n) {
  if (n === 0) return;
  const porFase = (copia.anoCorrente.acoes[copia.fase] ??= {});
  porFase[papel] = (porFase[papel] ?? 0) + n;
}

/** Gasta um recurso do papel, recusando se não houver o suficiente. */
export function gastarRecursoNaCopia(copia, papel, recurso, quantidade) {
  if (quantidade === 0) return;
  const disponivel = copia.recursos[papel][recurso];
  if (disponivel < quantidade) {
    throw new RangeError(`${papel} não tem ${recurso} suficiente: precisa ${quantidade}, tem ${disponivel}`);
  }
  copia.recursos[papel][recurso] = disponivel - quantidade;
}

/** Soma pontos brutos ao placar de um papel (R-10). */
export function pontuarNaCopia(copia, papel, contador, n = 1) {
  if (!copia.placar[papel]) return;
  copia.placar[papel][contador] = (copia.placar[papel][contador] ?? 0) + n;
}

/** Estrutura do ano corrente, recriada em cada F1. */
export function novoAnoCorrente({ pressaoControle = false, forcaRanking = false } = {}) {
  return {
    boletim: null,
    pressaoControle,
    forcaRanking,
    acoes: {},
    orcamento: { proposta: null, deliberacao: null, aprovado: null, saldo: null, blocoOferecido: false, blocoCedido: false },
    audiencia: null,
    margem: PARAMETROS.MARGEM_ERRO_PADRAO,
    publicacoesBasicas: 0,
    controle: { auditorias: [], pedidos: [], denuncias: [], revelacoes: [], responsabilizacaoFeita: false },
    crise: null,
    julgamento: null,
  };
}

export function pendentesVazios() {
  return { pressaoControle: false, vagasPerdidas: 0, dividaOrcamento: 0, forcaRanking: false };
}

export function placarInicial(papeis) {
  const placar = {
    EXE: {},
    LEG: { emendas: 0, julgamentos_coerentes: 0, julgamentos_incoerentes: 0, cpi_com_achado: 0 },
    CTL: { achados: 0, sancoes: 0, auditorias_sem_achado: 0 },
    SOC: { audiencias_atendidas: 0, denuncias_comprovadas: 0, coproducoes: 0 },
  };
  if (papeis.PAR) placar.PAR = {};
  return placar;
}
