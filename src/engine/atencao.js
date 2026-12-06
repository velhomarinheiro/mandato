// R-8.6 Atenção pós-crise. Uma crise com foco de atenção põe um tema na agenda: no ano
// seguinte, o EXE ganha legitimidade se atender ao foco e perde se o ignorar.
import { PARAMETROS } from './parametros.js';
import { registrarNaCopia } from './log.js';
import { aplicarDeltaSimplesNaCopia } from './efeitos.js';
import { buscarCrise, programasDoAno } from './comum.js';

export const ACOES_DE_FOCO = Object.freeze(['reserva_fiscal', 'medicao', 'publicacao_acessivel', 'audiencia_acolhida']);

/** R-8.6: a crise de um ano gera atenção? No último ano, só se o parâmetro mandar. */
export function criseAvaliavel(ano, cenario) {
  return ano < cenario.anos || PARAMETROS.ATENCAO_CRISE_NO_ANO_FINAL;
}

/** R-8.6: a decisão do ano corrente atende a uma opção de foco? */
export function focoAtendido(opcao, estado, dados) {
  const doAno = programasDoAno(estado);
  const aprovado = estado.anoCorrente.orcamento.aprovado ?? {};
  if (opcao.area !== undefined) return doAno.some((p) => p.area === opcao.area);
  if (opcao.carta !== undefined) return doAno.some((p) => p.carta === opcao.carta);
  switch (opcao.acao) {
    case 'reserva_fiscal': return (aprovado.reserva ?? 0) >= 1;
    case 'medicao': return (aprovado.medicao ?? 0) >= PARAMETROS.CUSTO_MEDICAO;
    case 'publicacao_acessivel': return doAno.filter((p) => p.publicacao === 'acessivel').length >= PARAMETROS.PUBLICACOES_ACESSIVEIS_FOCO;
    case 'audiencia_acolhida': return estado.anoCorrente.audiencia?.atendida === true;
    default: throw new RangeError(`foco de atenção desconhecido: ${JSON.stringify(opcao)}`);
  }
}

/** Ao revelar a crise (F5): guarda o foco para avaliar no ano seguinte. */
export function registrarFocoNaCopia(copia, dados, criseId) {
  const crise = buscarCrise(dados, criseId);
  if (!crise.foco_atencao?.length || !criseAvaliavel(copia.ano, dados.cenario)) return;
  const ano = Math.min(copia.ano + 1, dados.cenario.anos);
  copia.mandato.focosAtencao.push({ crise: crise.id, foco: structuredClone(crise.foco_atencao), ano, atendido: null });
}

/** F1 do ano seguinte: o Boletim Municipal anuncia o tema em evidência, sem dizer a recompensa. */
export function anunciarTemaNaCopia(copia) {
  const tema = copia.mandato.focosAtencao.find((f) => f.ano === copia.ano && f.atendido === null);
  if (!tema) return;
  copia.anoCorrente.boletim = { ...(copia.anoCorrente.boletim ?? {}), temaEmEvidencia: { crise: tema.crise, foco: structuredClone(tema.foco) } };
  registrarNaCopia(copia, 'tema_em_evidencia', { crise: tema.crise, foco: tema.foco });
}

/** Apuração (R-9.1, passo 2): basta atender a uma das opções do foco. */
export function avaliarAtencaoNaCopia(copia, dados) {
  for (const f of copia.mandato.focosAtencao.filter((x) => x.ano === copia.ano && x.atendido === null)) {
    f.atendido = f.foco.some((opcao) => focoAtendido(opcao, copia, dados));
    const delta = f.atendido ? PARAMETROS.LEGITIMIDADE_FOCO_ATENDIDO : PARAMETROS.LEGITIMIDADE_FOCO_IGNORADO;
    aplicarDeltaSimplesNaCopia(copia, 'legitimidade', delta);
    registrarNaCopia(copia, 'atencao_avaliada', { crise: f.crise, atendido: f.atendido, delta });
  }
}
