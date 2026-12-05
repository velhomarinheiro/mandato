import test from 'node:test';
import assert from 'node:assert/strict';
import { efeitoDoRegime, eficacia, efeitoDeValorEficaz, custoDaCarta, riscoDaCarta } from '../../src/engine/execucao.js';
import { visaoDoPapel } from '../../src/engine/visao.js';
import { DADOS, PAPEIS_COM_PAR, partidaEm, resolver, irAte, comAjuste } from '../helpers/fixtures.js';

const carta = (id) => DADOS.cartas.find((c) => c.id === id);
const PROPOSTA = { saude: 3, educacao: 2, mobilidade: 2, transparencia: 2, medicao: 0, reserva: 0 };

/** Partida parada na F3 do ano 1 com a proposta dada aprovada. */
function emExecucao({ proposta = PROPOSTA, papeis, ajuste, semente } = {}) {
  let e = partidaEm('F2', 'proposta', { papeis, ajuste, semente });
  e = resolver(e, { EXE: { proposta } });
  return resolver(e, { LEG: { opcao: 'aprovar' } });
}

// ---------- R-6.1 ----------

test('R-6.1 jogar carta paga o custo no envelope da área e cria o programa do ano', () => {
  const e = resolver(emExecucao(), { EXE: { programas: [{ carta: 'saude-equipes-familia' }] } });
  assert.equal(e.anoCorrente.orcamento.saldo.saude, 0);
  assert.equal(e.programas.length, 1);
  const p = e.programas[0];
  assert.equal(p.id, 'a1-saude-equipes-familia');
  assert.equal(p.detalhe.custo, 3);
  assert.equal(p.detalhe.entregasRealizadas, 2);
  assert.equal(e.fase, 'F4');
});

test('R-6.1 o custo de capacidade ocupa vagas do limite de programas, não a trilha capacidade', () => {
  const e0 = emExecucao({ proposta: { saude: 3, educacao: 2, mobilidade: 4, transparencia: 0, medicao: 0, reserva: 0 } });
  assert.equal(e0.recursos.EXE.limite_programas, 2);
  assert.throws(
    () => resolver(e0, { EXE: { programas: [{ carta: 'mobilidade-corredor-onibus' }, { carta: 'educacao-reforco-escolar' }] } }),
    /ocupam 3 vagas; limite é 2/,
  );
  const e = resolver(e0, { EXE: { programas: [{ carta: 'mobilidade-corredor-onibus' }] } });
  assert.equal(e.trilhas.capacidade, 5);
});

test('R-6.1 orçamento insuficiente no envelope ou carta repetida são recusados', () => {
  const e = emExecucao();
  assert.throws(() => resolver(e, { EXE: { programas: [{ carta: 'mobilidade-corredor-onibus' }] } }), /orçamento insuficiente em mobilidade/);
  assert.throws(() => resolver(e, { EXE: { programas: [{ carta: 'educacao-reforco-escolar' }, { carta: 'educacao-reforco-escolar' }] } }), /uma vez por ano/);
  assert.throws(() => resolver(e, { EXE: { programas: [{ carta: 'carta-inexistente' }] } }), /carta desconhecida/);
});

test('R-6.1 carta transversal é paga pelo envelope de área indicado', () => {
  const e = resolver(emExecucao(), { EXE: { programas: [{ carta: 'transversal-programa-integridade', fonte: 'educacao' }] } });
  assert.equal(e.anoCorrente.orcamento.saldo.educacao, 0);
  assert.throws(() => resolver(emExecucao(), { EXE: { programas: [{ carta: 'saude-equipes-familia', fonte: 'educacao' }] } }), /só pelo envelope saude/);
});

// ---------- R-3.5 e R-6.5 ----------

test('R-3.5 o efeito de valor do programa só entra na apuração do ano seguinte', () => {
  let e = resolver(emExecucao(), { EXE: { programas: [{ carta: 'saude-equipes-familia' }] } });
  const pendente = e.oculto.efeitosPendentes.find((x) => x.origem === 'a1-saude-equipes-familia');
  assert.deepEqual(pendente, { anoAplicacao: 2, area: 'saude', delta: 2, origem: 'a1-saude-equipes-familia' });
  e = irAte(e, { ano: 1, fase: 'F6', etapa: 'julgamento' });
  assert.equal(e.trilhas.valor.saude, 4);
  e = irAte(e, { ano: 2, fase: 'F6', etapa: 'julgamento' });
  assert.equal(e.trilhas.valor.saude, 6);
});

test('R-6.5 eficácia: 1,0 com capacidade ≥ 5, 0,5 abaixo, mais 0,5 com pressão de controle', () => {
  assert.equal(eficacia(5, false), 1);
  assert.equal(eficacia(4, false), 0.5);
  assert.equal(eficacia(6, true), 0.5);
  assert.equal(eficacia(3, true), 0.25);
  assert.equal(efeitoDeValorEficaz(3, 4, false), 1);
  assert.equal(efeitoDeValorEficaz(1, 4, false), 0);
  assert.equal(efeitoDeValorEficaz(3, 5, true), 1);
});

test('R-6.5 com capacidade baixa o efeito de valor registrado é reduzido', () => {
  const e = resolver(emExecucao({ ajuste: (x) => { x.trilhas.capacidade = 4; } }), { EXE: { programas: [{ carta: 'saude-equipes-familia' }] } });
  assert.equal(e.oculto.efeitosPendentes.find((x) => x.area === 'saude').delta, 1);
});

// ---------- R-6.2 ----------

test('R-6.2 o plano de entregas é registrado; sem plano, vale o número realizável', () => {
  const e = resolver(emExecucao(), { EXE: { programas: [{ carta: 'educacao-reforco-escolar', entregasPrevistas: 2 }, { carta: 'saude-busca-ativa-comunitaria' }] } });
  assert.equal(e.programas[0].entregasPrevistas, 2);
  assert.equal(e.programas[1].entregasPrevistas, 2);
});

// ---------- R-6.3 ----------

test('R-6.3 publicação acessível custa 1 de transparência, reduz o risco e abre o detalhe para CTL e SOC', () => {
  const e = resolver(emExecucao(), { EXE: { programas: [{ carta: 'saude-contrato-gestao-os', publicacao: 'acessivel' }] } });
  const p = e.programas[0];
  assert.equal(e.anoCorrente.orcamento.saldo.transparencia, 1);
  assert.equal(p.detalhe.risco, 1);
  assert.ok(visaoDoPapel(e, 'SOC').programas[0].detalhe);
  assert.ok(visaoDoPapel(e, 'CTL').programas[0].detalhe);
  assert.equal(visaoDoPapel(e, 'LEG').programas[0].detalhe, undefined);
});

test('R-6.3 sem publicação acessível o detalhe continua opaco para CTL e SOC', () => {
  const e = resolver(emExecucao(), { EXE: { programas: [{ carta: 'saude-contrato-gestao-os', publicacao: 'basica' }] } });
  assert.equal(visaoDoPapel(e, 'SOC').programas[0].detalhe, undefined);
  assert.equal(visaoDoPapel(e, 'CTL').programas[0].detalhe, undefined);
  assert.ok(visaoDoPapel(e, 'EXE').programas[0].detalhe);
});

test('R-6.3 publicações aumentam a transparência no fim do ano', () => {
  let e = resolver(emExecucao(), {
    EXE: { programas: [{ carta: 'saude-contrato-gestao-os', publicacao: 'acessivel' }, { carta: 'educacao-reforco-escolar', publicacao: 'basica' }] },
  });
  e = irAte(e, { fase: 'F5', etapa: 'resposta' });
  const antes = { ...e.trilhas };
  e = resolver(e);
  assert.equal(e.fase, 'F6');
  assert.equal(e.trilhas.transp_direito, antes.transp_direito + 2);
  assert.equal(e.trilhas.transp_fato, antes.transp_fato + 1);
});

test('R-6.3 mais de 4 publicações básicas no ano reduzem a transparência de fato', () => {
  let e = resolver(emExecucao(), { EXE: { programas: [{ carta: 'educacao-reforco-escolar', publicacao: 'basica' }] } });
  e = irAte(e, { fase: 'F5', etapa: 'resposta' });
  const antes = e.trilhas.transp_fato;
  e = comAjuste(e, (x) => { x.anoCorrente.publicacoesBasicas = 5; });
  e = resolver(e);
  assert.equal(e.fase, 'F6');
  assert.equal(e.trilhas.transp_fato, antes - 1);
});

test('R-6.3 publicação acessível sem saldo de transparência é recusada', () => {
  const e = emExecucao({ proposta: { saude: 3, educacao: 3, mobilidade: 3, transparencia: 0, medicao: 0, reserva: 0 } });
  assert.throws(() => resolver(e, { EXE: { programas: [{ carta: 'educacao-reforco-escolar', publicacao: 'acessivel' }] } }), /envelope de transparência/);
});

// ---------- R-6.4 ----------

test('R-6.4 efeito dos regimes de metas no ano seguinte', () => {
  assert.equal(efeitoDoRegime('sem_metas', 'santo'), 0);
  assert.equal(efeitoDoRegime('metas_internas', 'santo'), 1);
  assert.equal(efeitoDoRegime('metas_internas', 'honesto'), 1);
  assert.equal(efeitoDoRegime('metas_internas', 'gamer_reativo'), 0);
  assert.equal(efeitoDoRegime('metas_com_punicao', 'maniaco_racional'), 1);
  assert.equal(efeitoDoRegime('ranking_publico', 'honesto'), 1);
});

test('R-6.4 ranking público com perfil gamer gera gaming oculto; metas internas não', () => {
  const ajuste = (x) => { x.oculto.perfis = { saude: 'gamer_reativo', educacao: 'maniaco_racional', mobilidade: 'santo' }; };
  const e = resolver(emExecucao({ ajuste }), { EXE: { metas: { saude: 'ranking_publico', educacao: 'metas_internas', mobilidade: 'ranking_publico' } } });
  const gaming = e.oculto.riscos.filter((r) => r.tipo === 'gaming').map((r) => r.area);
  assert.deepEqual(gaming, ['saude']);
  assert.deepEqual(e.metas, { saude: 'ranking_publico', educacao: 'metas_internas', mobilidade: 'ranking_publico' });
  const efeitos = e.oculto.efeitosPendentes.filter((x) => x.origem.startsWith('metas-')).map((x) => x.area);
  assert.deepEqual(efeitos, ['saude', 'mobilidade']);
});

test('R-3.4 bônus por desempenho sob ranking faz até a unidade honesta maquiar o indicador', () => {
  const ajuste = (x) => { x.oculto.perfis = { saude: 'honesto', educacao: 'honesto', mobilidade: 'santo' }; };
  const metas = { saude: 'ranking_publico', educacao: 'ranking_publico', mobilidade: 'ranking_publico' };
  const sem = resolver(emExecucao({ ajuste }), { EXE: { metas, programas: [{ carta: 'educacao-reforco-escolar' }] } });
  assert.deepEqual(sem.oculto.riscos.filter((r) => r.tipo === 'gaming'), []);
  const com = resolver(emExecucao({ ajuste }), { EXE: { metas, programas: [{ carta: 'educacao-bonus-escolas' }] } });
  assert.deepEqual(com.oculto.riscos.filter((r) => r.tipo === 'gaming').map((r) => r.area), ['educacao']);
});

test('R-6.4 regime de metas inválido é recusado', () => {
  assert.throws(() => resolver(emExecucao(), { EXE: { metas: { saude: 'premio' } } }), /regime de metas inválido/);
});

// ---------- R-6.6 e R-6.7 ----------

test('R-6.6 contratação emergencial dobra as entregas e aumenta o risco de integridade em 2', () => {
  const e = resolver(emExecucao(), { EXE: { programas: [{ carta: 'educacao-reforco-escolar', emergencial: true }] } });
  assert.equal(e.programas[0].detalhe.entregasRealizadas, 6);
  assert.equal(e.trilhas.risco_integridade, 5);
});

test('R-6.7 favorecimento dá +1 de capital político e +1 de risco de integridade', () => {
  const e = resolver(emExecucao(), { EXE: { favorecimentos: 1 } });
  assert.equal(e.recursos.EXE.capital_politico, 4);
  assert.equal(e.trilhas.risco_integridade, 4);
  assert.ok(!visaoDoPapel(e, 'SOC').log.some((x) => x.tipo === 'favorecimento'));
});

test('R-4.1 cartas, contratações emergenciais e favorecimentos somam no máximo 3 ações', () => {
  const e = emExecucao();
  assert.throws(
    () => resolver(e, { EXE: { programas: [{ carta: 'educacao-reforco-escolar', emergencial: true }], favorecimentos: 2 } }),
    /excede 3 ações/,
  );
  assert.doesNotThrow(() => resolver(e, { EXE: { programas: [{ carta: 'educacao-reforco-escolar', emergencial: true }], favorecimentos: 1 } }));
});

// ---------- R-6.8 ----------

test('R-6.8 coprodução sem adesão da SOC gera entregas mas nenhum efeito de valor', () => {
  const e = resolver(emExecucao(), { EXE: { programas: [{ carta: 'saude-busca-ativa-comunitaria' }] } });
  assert.equal(e.programas[0].coproduzido, false);
  assert.equal(e.programas[0].detalhe.entregasRealizadas, 2);
  assert.equal(e.oculto.efeitosPendentes.filter((x) => x.origem === 'a1-saude-busca-ativa-comunitaria').length, 0);
});

test('R-6.8 com adesão secreta, a coprodução custa 1 de mobilização, pontua para a SOC e gera efeito', () => {
  const e = resolver(emExecucao(), {
    EXE: { programas: [{ carta: 'saude-busca-ativa-comunitaria' }] },
    SOC: { adesoes: ['saude-busca-ativa-comunitaria', 'mobilidade-orcamento-participativo'] },
  });
  assert.equal(e.programas[0].coproduzido, true);
  assert.equal(e.recursos.SOC.mobilizacao, 3);
  assert.equal(e.placar.SOC.coproducoes, 1);
  assert.equal(e.oculto.efeitosPendentes.find((x) => x.origem === 'a1-saude-busca-ativa-comunitaria').delta, 1);
});

test('R-6.8 a SOC só pode aderir a cartas de coprodução', () => {
  assert.throws(() => resolver(emExecucao(), { SOC: { adesoes: ['saude-equipes-familia'] } }), /não é de coprodução/);
});

// ---------- R-6.9 ----------

test('R-6.9 preço baixo do PAR reduz o custo em 1 e aumenta o risco em 1', () => {
  const e = resolver(emExecucao({ papeis: PAPEIS_COM_PAR }), {
    EXE: { programas: [{ carta: 'saude-contrato-gestao-os' }] },
    PAR: { precoBaixo: ['saude-contrato-gestao-os'] },
  });
  const p = e.programas[0];
  assert.equal(p.detalhe.custo, 2);
  assert.equal(p.detalhe.risco, 3);
  assert.equal(p.contratoPAR, true);
  assert.equal(e.recursos.PAR.propostas, 1);
  assert.ok(visaoDoPapel(e, 'PAR').programas[0].detalhe);
});

test('R-6.9 sem o papel PAR vale o preço normal', () => {
  const e = resolver(emExecucao(), { EXE: { programas: [{ carta: 'saude-contrato-gestao-os' }] } });
  assert.equal(e.programas[0].detalhe.custo, 3);
  assert.equal(e.programas[0].contratoPAR, false);
});

test('R-6.9 e R-7.4 custo e risco da carta conforme preço, publicação e pressão', () => {
  const c = carta('mobilidade-corredor-onibus');
  assert.equal(custoDaCarta(c, { pressaoControle: true, precoBaixo: false }), 5);
  assert.equal(custoDaCarta(c, { pressaoControle: true, precoBaixo: true }), 4);
  assert.equal(riscoDaCarta(c, { publicacao: 'acessivel', precoBaixo: false }), 1);
  assert.equal(riscoDaCarta(carta('saude-contrato-gestao-os'), { publicacao: 'nao', precoBaixo: true }), 3);
  assert.equal(riscoDaCarta(carta('saude-busca-ativa-comunitaria'), { publicacao: 'acessivel', precoBaixo: false }), 0);
});

test('Risco da carta: programas arriscados geram irregularidades ocultas com frequência proporcional ao risco', () => {
  let irregulares = 0;
  const n = 300;
  for (let i = 0; i < n; i++) {
    const e = resolver(emExecucao({ semente: `irr-${i}` }), { EXE: { programas: [{ carta: 'saude-contrato-gestao-os' }] } });
    if (e.oculto.riscos.some((r) => r.tipo === 'irregularidade')) irregulares++;
  }
  assert.ok(Math.abs(irregulares / n - 0.4) < 0.08, `${irregulares / n}`);
});
