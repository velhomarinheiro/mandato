// Critério de pronto dos Marcos 1 e 2: partidas completas com decisões fixas,
// reprodutíveis pela semente e reconstruíveis pelo log.
import test from 'node:test';
import assert from 'node:assert/strict';
import { criarPartida } from '../../src/engine/estado.js';
import { avancarFase, resolverEtapa, etapaAtual } from '../../src/engine/fases.js';
import { reconstruirPartida } from '../../src/engine/reconstruir.js';
import { visaoDoPapel } from '../../src/engine/visao.js';
import { cenario, DADOS, PAPEIS_COM_PAR, congelar } from '../helpers/fixtures.js';
import { decisoesRoteiro } from '../helpers/roteiro.js';

function jogarPartida(semente) {
  // Legitimidade máxima: com decisões padrão o governo ignora os focos de atenção (R-8.6);
  // aqui se testa a sequência completa, não o balanceamento.
  let estado = { ...criarPartida(cenario, semente, PAPEIS_COM_PAR) };
  estado = { ...estado, trilhas: { ...estado.trilhas, legitimidade: 10 } };
  let passos = 0;
  while (estado.status === 'em_andamento') {
    estado = avancarFase(estado, DADOS).estado;
    passos++;
    if (passos > 100) throw new Error('partida não terminou');
  }
  return { estado, passos };
}

function jogarComRoteiro(semente, papeis = PAPEIS_COM_PAR, aoResolver = () => {}) {
  let estado = criarPartida(cenario, semente, papeis);
  for (let n = 0; estado.status === 'em_andamento'; n++) {
    if (n > 400) throw new Error('partida não terminou');
    estado = resolverEtapa(estado, DADOS, decisoesRoteiro(estado)).estado;
    aoResolver(estado);
  }
  return estado;
}

test('R-2.1 com decisões padrão, uma partida completa percorre 4 anos de 6 fases', () => {
  const { estado, passos } = jogarPartida('marco-1');
  assert.equal(passos, 24);
  assert.equal(estado.status, 'encerrada');
  assert.equal(estado.resultado.motivo, 'fim_do_mandato');
  assert.equal(typeof estado.resultado.reeleito, 'boolean');
  const anosDasFases = estado.log.filter((x) => x.tipo === 'fase_resolvida').map((x) => x.ano);
  assert.deepEqual(anosDasFases, [1, 2, 3, 4].flatMap((a) => Array(6).fill(a)));
});

test('R-2.2 mesma semente e mesmas decisões reproduzem a mesma partida', () => {
  assert.deepEqual(jogarPartida('repetir').estado, jogarPartida('repetir').estado);
  assert.deepEqual(jogarComRoteiro('roteiro-1'), jogarComRoteiro('roteiro-1'));
});

test('R-2.2 o estado final é serializável em JSON sem perdas', () => {
  const estado = jogarComRoteiro('json');
  assert.deepEqual(JSON.parse(JSON.stringify(estado)), estado);
});

test('Marco 2: partidas roteirizadas usam todas as fases e terminam com pontuação por papel', () => {
  const tipos = new Set();
  let encerradas = 0;
  for (let i = 0; i < 40; i++) {
    const e = jogarComRoteiro(`roteiro-${i}`);
    e.log.forEach((x) => tipos.add(x.tipo));
    assert.ok(['encerrada', 'derrota_coletiva'].includes(e.status));
    assert.deepEqual(Object.keys(e.resultado.pontuacao).sort(), ['CTL', 'EXE', 'LEG', 'PAR', 'SOC']);
    for (const p of Object.values(e.resultado.pontuacao)) assert.ok(p.normalizado >= 0 && p.normalizado <= 100);
    if (e.status === 'encerrada') encerradas++;
  }
  assert.ok(encerradas > 0, 'ao menos uma partida chega ao fim do mandato');
  for (const t of ['boletim_publicado', 'audiencia_resolvida', 'orcamento_aprovado', 'programas_executados',
    'entregas_declaradas', 'resultado_do_controle', 'responsabilizacao', 'crise_respondida', 'relatorio_anual', 'contas_julgadas']) {
    assert.ok(tipos.has(t), `evento ${t} nunca ocorreu`);
  }
});

test('Regra de ouro 7: o estado é reconstruído a partir da semente e do log', () => {
  for (const semente of ['rec-1', 'rec-2', 'rec-3']) {
    const original = jogarComRoteiro(semente);
    assert.deepEqual(reconstruirPartida(DADOS, original.log), original);
  }
});

test('Regra de ouro 7: reconstrução também funciona no meio da partida', () => {
  let e = criarPartida(cenario, 'meio', PAPEIS_COM_PAR);
  for (let i = 0; i < 15; i++) e = resolverEtapa(e, DADOS, decisoesRoteiro(e)).estado;
  assert.deepEqual(reconstruirPartida(DADOS, e.log), e);
});

test('R-3.6 em nenhuma etapa a visão de um papel expõe informação oculta', () => {
  const PROIBIDO = /santo|honesto|gamer_reativo|maniaco_racional|confianca_civica|efeitosPendentes|alertaCorreto|apontaMaiorPeso/;
  jogarComRoteiro('neblina-total', PAPEIS_COM_PAR, (estado) => {
    for (const papel of ['EXE', 'LEG', 'CTL', 'SOC', 'PAR']) {
      const v = visaoDoPapel(estado, papel);
      assert.equal(v.trilhas.valor, undefined);
      assert.equal(v.oculto, undefined);
      assert.ok(!PROIBIDO.test(JSON.stringify(v)), `${papel} em ${estado.fase}/${estado.etapa}`);
      if (papel !== 'CTL') assert.equal(v.trilhas.risco_integridade, undefined);
      assert.deepEqual(Object.keys(v.placar), [papel]);
    }
  });
});

test('resolverEtapa não altera o estado recebido em nenhuma etapa', () => {
  let e = congelar(criarPartida(cenario, 'imutavel', PAPEIS_COM_PAR));
  for (let i = 0; i < 40 && e.status === 'em_andamento'; i++) {
    const antes = JSON.stringify(e);
    const proximo = resolverEtapa(e, DADOS, decisoesRoteiro(e)).estado;
    assert.equal(JSON.stringify(e), antes);
    e = congelar(proximo);
  }
});

test('etapaAtual informa fase, etapa e papéis que decidem', () => {
  const e = criarPartida(cenario, 'etapa', PAPEIS_COM_PAR);
  assert.deepEqual(etapaAtual(e, DADOS), { ano: 1, fase: 'F1', etapa: 'conjuntura', papeis: [] });
  const f3 = avancarFase(avancarFase(e, DADOS).estado, DADOS).estado;
  assert.deepEqual(etapaAtual(f3, DADOS).papeis, ['EXE', 'SOC', 'PAR']);
});
