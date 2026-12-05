import test from 'node:test';
import assert from 'node:assert/strict';
import { chanceDeAchado } from '../../src/engine/controle.js';
import { impactoDaRevelacao, alcanceDaRevelacao, expectativaDeSancao } from '../../src/engine/revelacao.js';
import { visaoDoPapel } from '../../src/engine/visao.js';
import { partidaEm, resolver, irAte, comAjuste } from '../helpers/fixtures.js';

const PROPOSTA = { saude: 3, educacao: 2, mobilidade: 2, transparencia: 2, medicao: 0, reserva: 0 };
const PROG = 'a1-educacao-reforco-escolar';

/**
 * Partida na F4/declaração do ano 1 com o reforço escolar executado.
 * `transp` controla a chance de achado (10 = 100%).
 */
function emDeclaracao({ transp = 10, publicacao = 'nao', ajuste } = {}) {
  let e = partidaEm('F2', 'proposta', {
    ajuste: (x) => { x.trilhas.transp_fato = transp; ajuste?.(x); },
  });
  e = resolver(e, { EXE: { proposta: PROPOSTA } });
  e = resolver(e, { LEG: { opcao: 'aprovar' } });
  return resolver(e, { EXE: { programas: [{ carta: 'educacao-reforco-escolar', publicacao }] } });
}

/** Declara 5 entregas (3 realizadas) e chega às ações seladas. */
const comFraude = (opcoes) => resolver(emDeclaracao(opcoes), { EXE: { entregas: { [PROG]: 5 } } });

// ---------- R-7.1 ----------

test('R-7.1 declarar entregas a maior gera um risco oculto com a diferença', () => {
  const e = comFraude();
  assert.equal(e.etapa, 'acoes');
  assert.equal(e.programas[0].entregasDeclaradas, 5);
  const risco = e.oculto.riscos.find((r) => r.tipo === 'declaracao_a_maior');
  assert.equal(risco.diferenca, 2);
  assert.ok(!JSON.stringify(visaoDoPapel(e, 'CTL')).includes('declaracao_a_maior'));
});

test('R-7.1 sem declaração, vale o número realizado', () => {
  const e = resolver(emDeclaracao());
  assert.equal(e.programas[0].entregasDeclaradas, 3);
  assert.ok(!e.oculto.riscos.some((r) => r.tipo === 'declaracao_a_maior'));
});

// ---------- R-7.2 e R-7.3 ----------

test('R-7.3 a chance de achado é 50% + 5% × transparência de fato', () => {
  assert.equal(chanceDeAchado(0), 0.5);
  assert.equal(chanceDeAchado(4), 0.7);
  assert.equal(chanceDeAchado(10), 1);
});

test('R-7.3 auditoria de programa encontra a declaração a maior e o CTL pontua', () => {
  const e = resolver(comFraude(), { CTL: { auditorias: [{ tipo: 'programa', id: PROG }] } });
  assert.equal(e.etapa, 'responsabilizacao');
  assert.equal(e.anoCorrente.controle.auditorias[0].achado, true);
  assert.equal(e.placar.CTL.achados, 1);
  assert.ok(e.oculto.riscos.find((r) => r.tipo === 'declaracao_a_maior').detectado);
  const rev = e.anoCorrente.controle.revelacoes[0];
  assert.equal(rev.origem, 'auditoria');
  assert.equal(rev.saliencia, 0.6);
  assert.equal(e.recursos.CTL.fichas_auditoria, 2);
  assert.ok(visaoDoPapel(e, 'CTL').programas[0].detalhe, 'programa auditado tem detalhe visível ao CTL');
});

test('R-7.3 auditoria de área encontra o gaming e os riscos dos programas da área', () => {
  const ajuste = (x) => { x.oculto.perfis.educacao = 'maniaco_racional'; };
  let e = partidaEm('F2', 'proposta', { ajuste: (x) => { x.trilhas.transp_fato = 10; ajuste(x); } });
  e = resolver(e, { EXE: { proposta: PROPOSTA } });
  e = resolver(e, { LEG: { opcao: 'aprovar' } });
  e = resolver(e, { EXE: { programas: [{ carta: 'educacao-reforco-escolar' }], metas: { educacao: 'ranking_publico' } } });
  e = resolver(e, { EXE: { entregas: { [PROG]: 4 } } });
  e = resolver(e, { CTL: { auditorias: [{ tipo: 'area', area: 'educacao' }] } });
  const tipos = e.anoCorrente.controle.revelacoes[0].riscos.map((r) => r.tipo).sort();
  assert.ok(tipos.includes('gaming') && tipos.includes('declaracao_a_maior'));
});

test('R-7.3 auditoria das contas gerais revela um passivo oculto e o aplica à Saúde Fiscal', () => {
  const e0 = comAjuste(comFraude(), (x) => { x.trilhas.fiscal = 8; });
  const passivo = e0.oculto.passivos.find((p) => !p.revelado);
  const e = resolver(e0, { CTL: { auditorias: [{ tipo: 'contas' }] } });
  assert.equal(e.oculto.passivos.find((p) => p.id === passivo.id).revelado, true);
  assert.equal(e.trilhas.fiscal, e0.trilhas.fiscal - passivo.valor);
  assert.deepEqual(visaoDoPapel(e, 'SOC').passivosRevelados[0], { id: passivo.id, valor: passivo.valor });
});

test('R-7.4 auditoria sem achado tira 1 ponto do CTL', () => {
  const e = resolver(resolver(emDeclaracao()), { CTL: { auditorias: [{ tipo: 'programa', id: PROG }] } });
  assert.equal(e.anoCorrente.controle.auditorias[0].achado, false);
  assert.equal(e.placar.CTL.auditorias_sem_achado, 1);
  assert.equal(e.fase, 'F5');
});

test('R-7.2 auditoria além das fichas ou de alvo inválido é recusada', () => {
  const e = comFraude();
  const alvo = { tipo: 'contas' };
  assert.throws(() => resolver(e, { CTL: { auditorias: [alvo, alvo, alvo, alvo] } }), /excede 3 ações/);
  assert.throws(() => resolver(e, { CTL: { auditorias: [{ tipo: 'programa', id: 'a1-nada' }] } }), /programa desconhecido/);
  assert.throws(() => resolver(e, { CTL: { auditorias: [{ tipo: 'bairro' }] } }), /alvo de auditoria inválido/);
});

// ---------- R-7.4 pressão de controle ----------

test('R-7.4 três auditorias no ano ativam a pressão de controle no ano seguinte', () => {
  let e = resolver(resolver(emDeclaracao({ transp: 2 })), {
    CTL: { auditorias: [{ tipo: 'programa', id: PROG }, { tipo: 'area', area: 'saude' }, { tipo: 'contas' }] },
  });
  assert.equal(e.pendentes.pressaoControle, true);
  e = irAte(e, { ano: 2, fase: 'F2', etapa: 'proposta' });
  assert.equal(e.anoCorrente.pressaoControle, true);
  assert.equal(e.pendentes.pressaoControle, false);
});

test('R-7.4 duas auditorias não ativam a pressão de controle', () => {
  const e = resolver(resolver(emDeclaracao({ transp: 2 })), { CTL: { auditorias: [{ tipo: 'area', area: 'saude' }, { tipo: 'area', area: 'mobilidade' }] } });
  assert.equal(e.pendentes.pressaoControle, false);
});

// ---------- R-7.5 ----------

test('R-7.5 responder ao pedido de acesso revela o detalhe à SOC e custa 1 vaga no ano seguinte', () => {
  let e = resolver(resolver(emDeclaracao({ transp: 2 })), { SOC: { pedidos: [PROG] } });
  assert.equal(e.etapa, 'resposta_pedidos');
  assert.equal(e.recursos.SOC.mobilizacao, 3);
  e = resolver(e, { EXE: { respostas: { [PROG]: 'responder' } } });
  assert.ok(visaoDoPapel(e, 'SOC').programas[0].detalhe);
  assert.equal(visaoDoPapel(e, 'CTL').programas[0].detalhe, undefined);
  assert.equal(e.pendentes.vagasPerdidas, 1);
  e = irAte(e, { ano: 2, fase: 'F2', etapa: 'proposta' });
  assert.equal(e.recursos.EXE.limite_programas, 1);
});

test('R-7.5 recusar o pedido custa 1 de legitimidade só se a transparência de direito for ≥ 5', () => {
  const pedir = (direito) => resolver(
    resolver(resolver(emDeclaracao({ transp: 2, ajuste: (x) => { x.trilhas.transp_direito = direito; } })), { SOC: { pedidos: [PROG] } }),
    { EXE: { respostas: { [PROG]: 'recusar' } } },
  );
  assert.equal(pedir(5).trilhas.legitimidade, 4);
  assert.equal(pedir(4).trilhas.legitimidade, 5);
});

test('R-7.2 pedidos de acesso são respondidos antes das auditorias e denúncias', () => {
  let e = resolver(comFraude(), { SOC: { pedidos: [PROG], denuncias: [PROG] }, CTL: { auditorias: [{ tipo: 'contas' }] } });
  assert.equal(e.anoCorrente.controle.auditorias[0].achado, null);
  assert.equal(e.anoCorrente.controle.denuncias[0].comprovada, null);
  e = resolver(e, { EXE: { respostas: { [PROG]: 'responder' } } });
  assert.notEqual(e.anoCorrente.controle.denuncias[0].comprovada, null);
});

// ---------- R-7.6 ----------

test('R-7.6 informação clara: o EXE paga 1 de capital político ou perde 1 de legitimidade', () => {
  const e0 = resolver(comFraude(), { CTL: { auditorias: [{ tipo: 'programa', id: PROG }] } });
  const id = e0.anoCorrente.controle.revelacoes[0].id;
  const pagando = resolver(e0, { EXE: { respostas: { [id]: 'pagar_capital' } } });
  assert.equal(pagando.recursos.EXE.capital_politico, 2);
  const semResposta = resolver(e0);
  assert.equal(semResposta.trilhas.legitimidade, pagando.trilhas.legitimidade - 1);
  assert.equal(semResposta.mandato.houveRespostaBranda, true);
});

test('R-7.6 parecer sancionador do CTL: custa 1 ficha, tira mais 1 de legitimidade e pontua', () => {
  const e0 = resolver(comFraude(), { CTL: { auditorias: [{ tipo: 'programa', id: PROG }] } });
  const id = e0.anoCorrente.controle.revelacoes[0].id;
  const branda = resolver(e0, { EXE: { respostas: { [id]: 'pagar_capital' } } });
  const dura = resolver(e0, { EXE: { respostas: { [id]: 'pagar_capital' } }, CTL: { pareceres: [id] } });
  assert.equal(dura.trilhas.legitimidade, branda.trilhas.legitimidade - 1);
  assert.equal(dura.recursos.CTL.fichas_auditoria, 1);
  assert.equal(dura.placar.CTL.sancoes, 1);
  assert.equal(dura.programas[0].sancionado, true);
  assert.equal(dura.mandato.houveSancao, true);
});

test('R-7.6 a CPI do LEG sanciona, pontua e só pode ser usada uma vez no mandato', () => {
  const e0 = resolver(comFraude(), { CTL: { auditorias: [{ tipo: 'programa', id: PROG }] } });
  const id = e0.anoCorrente.controle.revelacoes[0].id;
  const e = resolver(e0, { LEG: { cpi: id } });
  assert.equal(e.recursos.LEG.cpi, 0);
  assert.equal(e.placar.LEG.cpi_com_achado, 1);
  assert.equal(e.programas[0].sancionado, true);
  const semCpi = comAjuste(e0, (x) => { x.recursos.LEG.cpi = 0; });
  assert.throws(() => resolver(semCpi, { LEG: { cpi: id } }), /cpi suficiente/);
});

// ---------- R-7.7 ----------

test('R-7.7 impacto = ⌊3 × alcance × saliência × expectativa de sanção⌋', () => {
  assert.equal(impactoDaRevelacao({ alcance: 1, saliencia: 0.9, expectativa: 1 }), 2);
  assert.equal(impactoDaRevelacao({ alcance: 1, saliencia: 1, expectativa: 1 }), 3);
  assert.equal(impactoDaRevelacao({ alcance: 0.5, saliencia: 0.9, expectativa: 0.2 }), 0);
  assert.equal(impactoDaRevelacao({ alcance: 0, saliencia: 1, expectativa: 1 }), 0);
  assert.equal(impactoDaRevelacao({ alcance: 1, saliencia: 0.7, expectativa: 0.5 }), 1);
});

test('R-7.7 alcance = transparência de fato ÷ 10, com +0,3 se a SOC mobilizar, até 1', () => {
  assert.equal(alcanceDaRevelacao(2, false), 0.2);
  assert.equal(alcanceDaRevelacao(2, true), 0.5);
  assert.equal(alcanceDaRevelacao(9, true), 1);
});

test('R-7.7 expectativa de sanção: 1 com sanção no mandato, 0,5 só com resposta branda, 0,2 se nunca', () => {
  assert.equal(expectativaDeSancao({ houveSancao: true, houveRespostaBranda: true }), 1);
  assert.equal(expectativaDeSancao({ houveSancao: false, houveRespostaBranda: true }), 0.5);
  assert.equal(expectativaDeSancao({ houveSancao: false, houveRespostaBranda: false }), 0.2);
});

test('R-7.7 a revelação tira legitimidade conforme a fórmula', () => {
  const e0 = resolver(comFraude({ ajuste: (x) => { x.mandato.houveSancao = true; } }), { CTL: { auditorias: [{ tipo: 'programa', id: PROG }] } });
  const id = e0.anoCorrente.controle.revelacoes[0].id;
  const e = resolver(e0, { EXE: { respostas: { [id]: 'pagar_capital' } }, SOC: { mobilizar: [id] } });
  // alcance 1 (10/10 + 0,3, limitado), saliência 0,6, expectativa 1 → ⌊1,8⌋ = 1
  assert.equal(e.anoCorrente.controle.revelacoes[0].impacto, 1);
  assert.equal(e.trilhas.legitimidade, e0.trilhas.legitimidade - 1);
  assert.equal(e.recursos.SOC.mobilizacao, e0.recursos.SOC.mobilizacao - 1);
});

// ---------- R-7.8 ----------

test('R-7.8 com confiança cívica abaixo de 3, cada revelação tira 1 de mobilização no ano seguinte', () => {
  const e0 = resolver(comFraude({ ajuste: (x) => { x.oculto.confianca_civica = 2; } }), { CTL: { auditorias: [{ tipo: 'programa', id: PROG }] } });
  let e = resolver(e0);
  assert.equal(e.oculto.mobilizacaoPerdida, 1);
  e = irAte(e, { ano: 2, fase: 'F2', etapa: 'proposta' });
  const perdaPorCrise = e.log.filter((x) => x.tipo === 'revelacao_publica' && x.ano === 1).length;
  assert.equal(e.recursos.SOC.mobilizacao, Math.max(0, 3 - 1 - perdaPorCrise));
});

test('R-7.8 cada revelação seguida de sanção devolve 1 de confiança cívica', () => {
  const e0 = resolver(comFraude({ ajuste: (x) => { x.oculto.confianca_civica = 2; } }), { CTL: { auditorias: [{ tipo: 'programa', id: PROG }] } });
  const id = e0.anoCorrente.controle.revelacoes[0].id;
  const e = resolver(e0, { CTL: { pareceres: [id] } });
  assert.equal(e.oculto.confianca_civica, 3);
});

// ---------- R-7.9 e denúncias ----------

test('R-7.6 denúncia comprovada vira informação clara e pontua para a SOC', () => {
  const e = resolver(comFraude(), { SOC: { denuncias: [PROG] } });
  assert.equal(e.anoCorrente.controle.denuncias[0].comprovada, true);
  assert.equal(e.placar.SOC.denuncias_comprovadas, 1);
  assert.equal(e.anoCorrente.controle.revelacoes[0].origem, 'denuncia');
});

test('R-7.9 denúncia baseada em detalhe publicado tem saliência +0,3', () => {
  const opaca = resolver(comFraude(), { SOC: { denuncias: [PROG] } });
  const publicada = resolver(comFraude({ publicacao: 'acessivel' }), { SOC: { denuncias: [PROG] } });
  assert.equal(opaca.anoCorrente.controle.revelacoes[0].saliencia, 0.6);
  assert.equal(publicada.anoCorrente.controle.revelacoes[0].intermediada, true);
  assert.ok(Math.abs(publicada.anoCorrente.controle.revelacoes[0].saliencia - 0.9) < 1e-9);
});

test('R-7.9 denúncia baseada em detalhe obtido por pedido de acesso também é intermediada', () => {
  let e = resolver(comFraude(), { SOC: { pedidos: [PROG], denuncias: [PROG] } });
  e = resolver(e, { EXE: { respostas: { [PROG]: 'responder' } } });
  assert.equal(e.anoCorrente.controle.revelacoes[0].intermediada, true);
});

test('R-7.2 auditoria resolve antes da denúncia: o que a auditoria achou não é denunciado de novo', () => {
  const e = resolver(comFraude(), { CTL: { auditorias: [{ tipo: 'programa', id: PROG }] }, SOC: { denuncias: [PROG] } });
  assert.equal(e.anoCorrente.controle.auditorias[0].achado, true);
  assert.equal(e.anoCorrente.controle.denuncias[0].comprovada, false);
  assert.equal(e.anoCorrente.controle.revelacoes.length, 1);
});

test('R-4.1 a SOC faz no máximo 3 ações na F4 (pedidos, denúncias e mobilizações)', () => {
  const e = comFraude();
  assert.throws(() => resolver(e, { SOC: { pedidos: [PROG, PROG], denuncias: [PROG, PROG] } }), /excede 3 ações/);
});
