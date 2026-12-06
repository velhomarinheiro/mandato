// F5 Crise (R-8) e sinal de alerta do Boletim (R-5.1).
import { PARAMETROS } from './parametros.js';
import { escolherPonderado, chance, inteiro } from './rng.js';
import { sortearNaCopia, buscarCrise, verificarLimiteDeAcoes, registrarAcoesNaCopia, gastarRecursoNaCopia } from './comum.js';
import { aplicarDeltaSimplesNaCopia, pagarCustoPosExecucaoNaCopia } from './efeitos.js';
import { aplicarRevelacaoNaCopia } from './revelacao.js';
import { registrarNaCopia } from './log.js';
import { registrarFocoNaCopia } from './atencao.js';

const COMPARADORES = {
  '<=': (a, b) => a <= b,
  '>=': (a, b) => a >= b,
  '<': (a, b) => a < b,
  '>': (a, b) => a > b,
  '==': (a, b) => a === b,
};

/** R-8.2: valores do tabuleiro usados pelos modificadores (trilhas e contadores derivados). */
export function contadoresDoTabuleiro(estado) {
  return {
    ...Object.fromEntries(PARAMETROS.TRILHAS_SIMPLES.map((t) => [t, estado.trilhas[t]])),
    confianca_civica: estado.oculto.confianca_civica,
    regime_punitivo_ou_ranking: Object.values(estado.metas).filter((r) => PARAMETROS.REGIMES_COM_GAMING.includes(r)).length,
    passivos_ocultos: estado.oculto.passivos.filter((p) => !p.revelado).length,
    audiencias_ignoradas: estado.mandato.audienciasIgnoradas,
  };
}

/** R-8.2: peso = peso_base × multiplicadores cujas condições valem no tabuleiro. */
export function pesoDaCrise(crise, contadores) {
  let peso = crise.peso_base;
  for (const m of crise.modificadores ?? []) {
    const comparar = COMPARADORES[m.op];
    if (!comparar) throw new RangeError(`operador inválido no modificador de ${crise.id}: ${m.op}`);
    if (!(m.trilha in contadores)) throw new RangeError(`modificador de ${crise.id} usa valor desconhecido: ${m.trilha}`);
    if (comparar(contadores[m.trilha], m.valor)) peso *= m.mult;
  }
  return peso;
}

export function crisesDisponiveis(estado, dados) {
  return dados.crises.filter((c) => !estado.crisesOcorridas.includes(c.id));
}

/** R-8.2: crise de maior peso no momento (empate: ordem do catálogo). */
export function criseDeMaiorPeso(estado, dados) {
  const contadores = contadoresDoTabuleiro(estado);
  let melhor = null;
  for (const c of crisesDisponiveis(estado, dados)) {
    const peso = pesoDaCrise(c, contadores);
    if (!melhor || peso > melhor.peso) melhor = { id: c.id, peso };
  }
  return melhor?.id ?? null;
}

/** R-5.1: sinal de alerta do Boletim. 70% aponta a crise de maior peso; 30%, uma ao acaso. */
export function publicarBoletimNaCopia(copia, dados) {
  const disponiveis = crisesDisponiveis(copia, dados);
  if (disponiveis.length === 0) return;
  const correto = sortearNaCopia(copia, chance, PARAMETROS.CHANCE_ALERTA_CORRETO);
  const alerta = correto
    ? criseDeMaiorPeso(copia, dados)
    : disponiveis[sortearNaCopia(copia, inteiro, 0, disponiveis.length - 1)].id;
  copia.anoCorrente.boletim = { alerta };
  copia.oculto.alertaCorreto = correto;
  registrarNaCopia(copia, 'boletim_publicado', { alerta });
  registrarNaCopia(copia, 'boletim_sorteio', { alerta, apontaMaiorPeso: correto }, ['ARB']);
}

/** R-8.2: sorteio ponderado ao entrar na F5. */
export function sortearCriseNaCopia(copia, dados) {
  const contadores = contadoresDoTabuleiro(copia);
  const itens = crisesDisponiveis(copia, dados)
    .map((c) => ({ item: c.id, peso: pesoDaCrise(c, contadores) }))
    .filter((x) => x.peso > 0);
  if (itens.length === 0) return;
  const id = sortearNaCopia(copia, escolherPonderado, itens);
  copia.anoCorrente.crise = { id, sorteada: id, vetada: false, resposta: null, prevencaoFiscalRestante: 0 };
  registrarNaCopia(copia, 'crise_sorteada', { crise: id, pesos: itens });
}

/** R-8.3: a prevenção está ativa? */
export function prevencaoAtiva(estado, crise) {
  const p = crise.prevencao;
  if (!p) return false;
  if (p.reserva_fiscal_minima !== undefined) return estado.recursos.EXE.reserva >= p.reserva_fiscal_minima;
  if (p.carta) return estado.programas.some((prog) => prog.carta === p.carta && prog.ano <= estado.ano);
  return false;
}

/** Aplica um delta de fiscal da crise, descontando a prevenção restante (R-8.3). */
function aplicarFiscalDaCriseNaCopia(copia, delta) {
  let d = delta;
  const crise = copia.anoCorrente.crise;
  if (d < 0 && crise.prevencaoFiscalRestante > 0) {
    const abatido = Math.min(crise.prevencaoFiscalRestante, -d);
    crise.prevencaoFiscalRestante -= abatido;
    d += abatido;
  }
  if (d !== 0) aplicarDeltaSimplesNaCopia(copia, 'fiscal', d);
}

/** Aplica o efeito (imediato ou de resposta) de uma crise. */
function aplicarEfeitoDaCriseNaCopia(copia, crise, efeito, { mobilizada = false } = {}) {
  for (const [chave, valor] of Object.entries(efeito)) {
    switch (chave) {
      case 'revelacao': {
        const reducao = prevencaoAtiva(copia, crise) ? crise.prevencao.reduz_saliencia ?? 0 : 0;
        const impacto = aplicarRevelacaoNaCopia(copia, { saliencia: Math.max(0, crise.saliencia - reducao), mobilizada });
        copia.anoCorrente.crise.impactoRevelacao = impacto;
        registrarNaCopia(copia, 'revelacao_publica', { origem: 'crise', crise: crise.id, impacto });
        break;
      }
      case 'revela_passivos_ocultos': {
        const ocultos = copia.oculto.passivos.filter((p) => !p.revelado);
        const total = ocultos.reduce((s, p) => s + p.valor, 0);
        copia.oculto.passivos = copia.oculto.passivos.map((p) => ({ ...p, revelado: true }));
        if (ocultos.length) {
          registrarNaCopia(copia, 'passivos_revelados', { passivos: ocultos.map(({ id, valor }) => ({ id, valor })), origem: crise.id });
          aplicarFiscalDaCriseNaCopia(copia, -total);
        }
        break;
      }
      case 'zera_bonus_gaming':
        for (const r of copia.oculto.riscos) {
          if (r.tipo === 'gaming' && r.ano === copia.ano) r.detectado = true;
        }
        break;
      case 'forca_regime_ranking':
        copia.pendentes.forcaRanking = true;
        break;
      case 'orcamento':
        if (valor < 0) {
          const pago = pagarCustoPosExecucaoNaCopia(copia, -valor);
          registrarNaCopia(copia, 'custo_pos_execucao', { custo: -valor, ...pago }, ['todos']);
        }
        break;
      case 'fiscal':
        aplicarFiscalDaCriseNaCopia(copia, valor);
        break;
      default:
        aplicarDeltaSimplesNaCopia(copia, chave, valor);
    }
  }
}

/** Etapa F5/sorteio: o árbitro pode vetar e escolher outra crise (R-8.2); aplica o efeito imediato. */
export function resolverSorteioCrise(copia, dados, decisoes) {
  const atual = copia.anoCorrente.crise;
  if (!atual) return;
  const substituta = decisoes.ARB?.substituta;
  if (substituta !== undefined && substituta !== atual.id) {
    buscarCrise(dados, substituta);
    if (copia.crisesOcorridas.includes(substituta)) throw new RangeError(`crise já ocorrida: ${substituta}`);
    atual.id = substituta;
    atual.vetada = true;
    registrarNaCopia(copia, 'crise_vetada', { sorteada: atual.sorteada, escolhida: substituta });
  }
  const crise = buscarCrise(dados, atual.id);
  copia.crisesOcorridas.push(crise.id);

  const mobilizada = Boolean(decisoes.SOC?.mobilizar);
  if (mobilizada) {
    verificarLimiteDeAcoes(copia, 'SOC', 1);
    gastarRecursoNaCopia(copia, 'SOC', 'mobilizacao', PARAMETROS.CUSTO_MOBILIZAR_REVELACAO);
    registrarAcoesNaCopia(copia, 'SOC', 1);
  }
  atual.prevencaoFiscalRestante = prevencaoAtiva(copia, crise) ? crise.prevencao.reduz?.fiscal ?? 0 : 0;
  aplicarEfeitoDaCriseNaCopia(copia, crise, crise.efeito_imediato ?? {}, { mobilizada });
  registrarNaCopia(copia, 'crise_revelada', { crise: crise.id, papelAtingido: crise.papel_atingido, prevencao: prevencaoAtiva(copia, crise) });
  registrarFocoNaCopia(copia, dados, crise.id); // R-8.6
}

/** R-8.4: a resposta é legal se o papel puder pagar os recursos que ela consome. */
export function respostaLegal(estado, resposta) {
  const ef = resposta.efeito ?? {};
  if ((ef.capital_politico ?? 0) < 0 && estado.recursos.EXE.capital_politico < -ef.capital_politico) return false;
  if ((ef.mobilizacao ?? 0) < 0 && estado.recursos.SOC.mobilizacao < -ef.mobilizacao) return false;
  return true;
}

/** Etapa F5/resposta: o papel atingido escolhe; sem resposta, vale a pior opção (R-8.4). */
export function resolverRespostaCrise(copia, dados, decisoes) {
  const atual = copia.anoCorrente.crise;
  if (!atual) return;
  const crise = buscarCrise(dados, atual.id);
  const escolhida = decisoes[crise.papel_atingido]?.resposta;
  let resposta;
  if (escolhida === undefined) {
    resposta = crise.respostas.find((r) => r.id === crise.resposta_padrao);
  } else {
    resposta = crise.respostas.find((r) => r.id === escolhida);
    if (!resposta) throw new RangeError(`resposta inválida para ${crise.id}: ${escolhida}`);
    if (!respostaLegal(copia, resposta)) throw new RangeError(`recursos insuficientes para a resposta ${escolhida}`);
  }
  atual.resposta = resposta.id;
  atual.padrao = escolhida === undefined;
  aplicarEfeitoDaCriseNaCopia(copia, crise, resposta.efeito ?? {});
  registrarNaCopia(copia, 'crise_respondida', { crise: crise.id, resposta: resposta.id, padrao: atual.padrao });
}
