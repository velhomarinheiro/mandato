import test from 'node:test';
import assert from 'node:assert/strict';
import { validarCenario, validarCartas, validarCrises, validarDados } from '../../src/dados/validar.js';
import cenarioJson from '../../data/cenarios/porto-esperanca.json' with { type: 'json' };
import programasJson from '../../data/cartas/programas.json' with { type: 'json' };
import crisesJson from '../../data/crises.json' with { type: 'json' };

const copia = (x) => structuredClone(x);
const erros = (problemas) => problemas.filter((p) => p.nivel === 'erro');
const temErro = (problemas, caminho, trecho) =>
  erros(problemas).some((p) => p.caminho === caminho && (!trecho || p.mensagem.includes(trecho)));

function dadosValidos() {
  return { cenario: copia(cenarioJson), programas: copia(programasJson), crises: copia(crisesJson) };
}

/** Valida o pacote completo depois de aplicar `alterar` aos dados válidos. */
function validarCom(alterar) {
  const d = dadosValidos();
  alterar(d);
  return validarDados(d);
}

// ---------- dados do repositório ----------

test('os dados do repositório são válidos', () => {
  const problemas = validarDados(dadosValidos());
  assert.deepEqual(erros(problemas), []);
});

test('cada problema traz nível, arquivo, caminho e mensagem', () => {
  const problemas = validarCom((d) => { delete d.cenario.nome; });
  const p = problemas.find((x) => x.caminho === 'nome');
  assert.deepEqual(Object.keys(p).sort(), ['arquivo', 'caminho', 'mensagem', 'nivel']);
  assert.equal(p.arquivo, 'cenarios/porto-esperanca.json');
});

// ---------- cenário ----------

test('R-2.5 cenário: campos obrigatórios ausentes são apontados', () => {
  const c = copia(cenarioJson);
  delete c.trilhas_iniciais.fiscal;
  delete c.recursos_anuais.CTL;
  const p = validarCenario(c);
  assert.ok(temErro(p, 'trilhas_iniciais.fiscal', 'ausente'));
  assert.ok(temErro(p, 'recursos_anuais.CTL', 'ausente'));
});

test('R-3.1 cenário: trilhas iniciais devem ser inteiros de 0 a 10', () => {
  const c = copia(cenarioJson);
  c.trilhas_iniciais.capacidade = 11;
  c.trilhas_iniciais.valor.saude = 2.5;
  c.trilhas_iniciais.transp_fato = '3';
  const p = validarCenario(c);
  assert.ok(temErro(p, 'trilhas_iniciais.capacidade', 'entre 0 e 10'));
  assert.ok(temErro(p, 'trilhas_iniciais.valor.saude', 'inteiro'));
  assert.ok(temErro(p, 'trilhas_iniciais.transp_fato', 'inteiro'));
});

test('R-9.3 cenário: legitimidade ou fiscal inicial 0 encerraria a partida antes de começar', () => {
  const c = copia(cenarioJson);
  c.trilhas_iniciais.legitimidade = 0;
  assert.ok(temErro(validarCenario(c), 'trilhas_iniciais.legitimidade', 'derrota coletiva'));
});

test('R-2.4 cenário: as áreas são exatamente saude, educacao e mobilidade', () => {
  const c = copia(cenarioJson);
  c.areas = ['saude', 'seguranca'];
  assert.ok(temErro(validarCenario(c), 'areas'));
});

test('R-2.6 cenário: as chances dos perfis cobrem os quatro perfis e somam 1', () => {
  const c = copia(cenarioJson);
  c.perfis_unidade_chances.santo = 0.3;
  assert.ok(temErro(validarCenario(c), 'perfis_unidade_chances', 'somar 1'));
  const d = copia(cenarioJson);
  delete d.perfis_unidade_chances.honesto;
  d.perfis_unidade_chances.santo = 0.6;
  assert.ok(temErro(validarCenario(d), 'perfis_unidade_chances.honesto', 'ausente'));
  const e = copia(cenarioJson);
  e.perfis_unidade_chances.vilao = 0;
  assert.ok(temErro(validarCenario(e), 'perfis_unidade_chances.vilao', 'desconhecido'));
});

test('R-2.7 cenário: passivos ocultos têm valor mínimo de 1 e mínimo ≤ máximo', () => {
  const c = copia(cenarioJson);
  c.passivos_ocultos.valor_min = 4;
  assert.ok(temErro(validarCenario(c), 'passivos_ocultos', 'valor_min'));
  const d = copia(cenarioJson);
  d.passivos_ocultos.valor_min = 0;
  assert.ok(temErro(validarCenario(d), 'passivos_ocultos.valor_min'));
});

test('R-4 cenário: recursos anuais são inteiros não negativos', () => {
  const c = copia(cenarioJson);
  c.recursos_anuais.LEG.emendas = -1;
  c.recursos_anuais.EXE.orcamento_minimo = 'quatro';
  const p = validarCenario(c);
  assert.ok(temErro(p, 'recursos_anuais.LEG.emendas'));
  assert.ok(temErro(p, 'recursos_anuais.EXE.orcamento_minimo'));
});

test('R-9.6 cenário: a recuperação fiscal, se houver, tem divisor inteiro ≥ 1 e opções booleanas', () => {
  const c = copia(cenarioJson);
  c.recuperacao_fiscal = { conta_reserva: 'sim', conta_sobra: true, divisor: 0 };
  const p = validarCenario(c);
  assert.ok(temErro(p, 'recuperacao_fiscal.divisor'));
  assert.ok(temErro(p, 'recuperacao_fiscal.conta_reserva', 'booleano'));
  const sem = copia(cenarioJson);
  delete sem.recuperacao_fiscal;
  assert.deepEqual(erros(validarCenario(sem)), []);
});

// ---------- cartas ----------

test('R-6.1 cartas: campos obrigatórios e tipos de cada carta', () => {
  const p = copia(programasJson);
  delete p.cartas[0].custo_orcamento;
  p.cartas[1].custo_capacidade = 0;
  p.cartas[2].risco = 4;
  p.cartas[3].tipo = 'parceria';
  p.cartas[4].exige_soc = 'nao';
  const r = validarCartas(p, cenarioJson);
  assert.ok(temErro(r, 'cartas[0].custo_orcamento', 'ausente'));
  assert.ok(temErro(r, 'cartas[1].custo_capacidade'));
  assert.ok(temErro(r, 'cartas[2].risco', 'entre 0 e 3'));
  assert.ok(temErro(r, 'cartas[3].tipo'));
  assert.ok(temErro(r, 'cartas[4].exige_soc', 'booleano'));
});

test('R-6.1 cartas: ids são únicos e a área é uma área do cenário ou null', () => {
  const p = copia(programasJson);
  p.cartas[1].id = p.cartas[0].id;
  p.cartas[2].area = 'cultura';
  const r = validarCartas(p, cenarioJson);
  assert.ok(temErro(r, 'cartas[1].id', 'repetido'));
  assert.ok(temErro(r, 'cartas[2].area'));
});

test('R-6.8 cartas: tipo coproducao e exige_soc andam juntos', () => {
  const p = copia(programasJson);
  const i = p.cartas.findIndex((c) => c.tipo === 'coproducao');
  p.cartas[i].exige_soc = false;
  assert.ok(temErro(validarCartas(p, cenarioJson), `cartas[${i}].exige_soc`, 'coproducao'));
});

test('R-6.1 cartas: carta transversal (área null) não pode ter efeito de valor', () => {
  const p = copia(programasJson);
  const i = p.cartas.findIndex((c) => c.area === null);
  p.cartas[i].efeito_valor = 2;
  assert.ok(temErro(validarCartas(p, cenarioJson), `cartas[${i}].efeito_valor`, 'transversal'));
});

test('R-6.1 cartas: efeitos extras só usam trilhas e recursos conhecidos, com valores inteiros', () => {
  const p = copia(programasJson);
  p.cartas[0].efeitos_extras = { felicidade: 1, legitimidade: 0.5 };
  const r = validarCartas(p, cenarioJson);
  assert.ok(temErro(r, 'cartas[0].efeitos_extras.felicidade', 'desconhecido'));
  assert.ok(temErro(r, 'cartas[0].efeitos_extras.legitimidade', 'inteiro'));
});

test('R-6.1 cartas: lista vazia ou ausente é erro', () => {
  assert.ok(temErro(validarCartas({ cartas: [] }, cenarioJson), 'cartas', 'vazia'));
  assert.ok(temErro(validarCartas({}, cenarioJson), 'cartas', 'ausente'));
});

test('cartas: falta de texto "na vida real" ou fonte gera aviso, não erro', () => {
  const p = copia(programasJson);
  delete p.cartas[0].fonte;
  const r = validarCartas(p, cenarioJson);
  assert.deepEqual(erros(r), []);
  assert.ok(r.some((x) => x.nivel === 'aviso' && x.caminho === 'cartas[0].fonte'));
});

// ---------- crises ----------

test('R-8.1 crises: campos obrigatórios e tipos de cada crise', () => {
  const c = copia(crisesJson);
  delete c.crises[0].nome;
  c.crises[1].saliencia = 1.5;
  c.crises[2].peso_base = 0;
  c.crises[3].papel_atingido = 'IMP';
  const r = validarCrises(c, cenarioJson);
  assert.ok(temErro(r, 'crises[0].nome', 'ausente'));
  assert.ok(temErro(r, 'crises[1].saliencia', 'entre 0 e 1'));
  assert.ok(temErro(r, 'crises[2].peso_base'));
  assert.ok(temErro(r, 'crises[3].papel_atingido'));
});

test('R-8.2 crises: modificadores usam trilhas ou contadores conhecidos e operadores válidos', () => {
  const c = copia(crisesJson);
  c.crises[0].modificadores = [{ trilha: 'humor', op: '>=', valor: 1, mult: 2 }, { trilha: 'fiscal', op: '=<', valor: 3, mult: 2 }];
  const r = validarCrises(c, cenarioJson);
  assert.ok(temErro(r, 'crises[0].modificadores[0].trilha', 'desconhecid'));
  assert.ok(temErro(r, 'crises[0].modificadores[1].op'));
});

test('R-8.4 crises: há ao menos duas respostas com ids únicos e a resposta padrão existe', () => {
  const c = copia(crisesJson);
  c.crises[0].resposta_padrao = 'fugir';
  c.crises[1].respostas = [c.crises[1].respostas[0]];
  c.crises[2].respostas[1].id = c.crises[2].respostas[0].id;
  const r = validarCrises(c, cenarioJson);
  assert.ok(temErro(r, 'crises[0].resposta_padrao', 'fugir'));
  assert.ok(temErro(r, 'crises[1].respostas', 'duas'));
  assert.ok(temErro(r, 'crises[2].respostas[1].id', 'repetido'));
});

test('R-8.4 crises: efeitos só usam chaves que o motor sabe aplicar', () => {
  const c = copia(crisesJson);
  c.crises[0].respostas[0].efeito = { fiscal: 1, sorte: 2 };
  c.crises[1].efeito_imediato = { revelacao: 'sim' };
  c.crises[2].respostas[0].efeito = { orcamento: 3 };
  const r = validarCrises(c, cenarioJson);
  assert.ok(temErro(r, 'crises[0].respostas[0].efeito.sorte', 'desconhecid'));
  assert.ok(temErro(r, 'crises[1].efeito_imediato.revelacao', 'true'));
  assert.ok(temErro(r, 'crises[2].respostas[0].efeito.orcamento', 'negativo'));
});

test('R-8.3 crises: a prevenção é por reserva mínima ou por carta existente, e só reduz fiscal ou saliência', () => {
  const c = copia(crisesJson);
  const i = c.crises.findIndex((x) => x.prevencao?.carta);
  c.crises[i].prevencao.carta = 'carta-que-nao-existe';
  const j = c.crises.findIndex((x) => x.prevencao?.reserva_fiscal_minima !== undefined);
  c.crises[j].prevencao.reduz = { legitimidade: 1 };
  const r = validarDados({ cenario: copia(cenarioJson), programas: copia(programasJson), crises: c });
  assert.ok(temErro(r, `crises[${i}].prevencao.carta`, 'carta-que-nao-existe'));
  assert.ok(temErro(r, `crises[${j}].prevencao.reduz.legitimidade`));
});

test('R-8.2 crises: o catálogo precisa de ao menos uma crise por ano do mandato', () => {
  const r = validarCom((d) => { d.crises.crises = d.crises.crises.slice(0, 3); });
  assert.ok(temErro(r, 'crises', 'ao menos 4'));
});

test('R-8.3 referências cruzadas: a prevenção da carta aponta para uma crise do catálogo', () => {
  const r = validarCom((d) => {
    d.programas.cartas.find((x) => x.prevencao).prevencao = 'crise-inexistente';
  });
  assert.ok(erros(r).some((p) => p.arquivo === 'cartas/programas.json' && p.mensagem.includes('crise-inexistente')));
});

test('R-8.3 referências cruzadas: carta e crise que se citam devem concordar (aviso)', () => {
  const r = validarCom((d) => {
    const carta = d.programas.cartas.find((x) => x.id === 'transversal-plano-contingencia');
    delete carta.prevencao;
  });
  assert.ok(r.some((p) => p.nivel === 'aviso' && p.mensagem.includes('transversal-plano-contingencia')));
});

test('R-3.4 cartas: incentivo_gaming é opcional e vai de 0 a 2', () => {
  assert.deepEqual(erros(validarCom(() => {})), []);
  const p = validarCom((d) => { d.programas.cartas[0].incentivo_gaming = 3; });
  assert.ok(erros(p).some((x) => x.caminho.endsWith('incentivo_gaming')));
});

// ---------- R-6.11 setor do Plano Diretor e forma de contratação ----------

const cartaPorId = (d, id) => d.programas.cartas.find((c) => c.id === id);

test('R-6.11 todas as cartas do catálogo atual passam na validação de setor e contratado', () => {
  const problemas = validarCom(() => {});
  assert.deepEqual(erros(problemas).filter((p) => /setor|contratado/.test(p.caminho)), []);
  for (const c of programasJson.cartas) {
    assert.ok(['nucleo_estrategico', 'atividade_exclusiva', 'servico_nao_exclusivo', 'producao_mercado'].includes(c.setor), c.id);
    assert.ok([null, 'OS', 'empresa'].includes(c.contratado), c.id);
  }
});

test('R-6.11 validador rejeita setor ou contratado desconhecidos, e campos ausentes', () => {
  assert.ok(temErro(validarCom((d) => { d.programas.cartas[0].setor = 'privado'; }), 'cartas[0].setor', 'setor inválido'));
  assert.ok(temErro(validarCom((d) => { d.programas.cartas[0].contratado = 'ONG'; }), 'cartas[0].contratado', 'contratado inválido'));
  assert.ok(temErro(validarCom((d) => { delete d.programas.cartas[0].setor; }), 'cartas[0].setor'));
  assert.ok(temErro(validarCom((d) => { delete d.programas.cartas[0].contratado; }), 'cartas[0].contratado'));
});

test('R-6.11 validador rejeita contrato sem contratado', () => {
  const p = validarCom((d) => { cartaPorId(d, 'educacao-transporte-terceirizado').contratado = null; });
  assert.ok(erros(p).some((x) => x.caminho.endsWith('.contratado') && x.mensagem.includes('contrato exige')));
});

test('R-6.11 validador rejeita contrato com OS fora de serviço não exclusivo', () => {
  const p = validarCom((d) => { cartaPorId(d, 'mobilidade-corredor-onibus').contratado = 'OS'; });
  assert.ok(erros(p).some((x) => x.caminho.endsWith('.contratado') && x.mensagem.includes('serviço não exclusivo')));
});

test('R-6.11 validador rejeita contrato em atividade exclusiva ou no núcleo estratégico', () => {
  for (const setor of ['atividade_exclusiva', 'nucleo_estrategico']) {
    const p = validarCom((d) => { cartaPorId(d, 'saude-contrato-gestao-os').setor = setor; });
    assert.ok(erros(p).some((x) => x.caminho.endsWith('.setor') && x.mensagem.includes('não pode ser contratad')), setor);
  }
});

test('R-6.11 carta que não é contrato não tem contratado', () => {
  const p = validarCom((d) => { cartaPorId(d, 'saude-equipes-familia').contratado = 'empresa'; });
  assert.ok(erros(p).some((x) => x.caminho.endsWith('.contratado') && x.mensagem.includes('só cartas do tipo contrato')));
});

// ---------- R-8.6 foco de atenção ----------

test('R-8.6 crises: foco_atencao é opcional e cada opção tem area, carta ou acao válidos', () => {
  assert.deepEqual(erros(validarCom((d) => { delete d.crises.crises[0].foco_atencao; })), []);
  const idx = (d, id) => d.crises.crises.findIndex((c) => c.id === id);
  const casos = [
    [(c) => { c.foco_atencao = [{ acao: 'rezar' }]; }, '.acao', 'ação inválida'],
    [(c) => { c.foco_atencao = [{ area: 'lazer' }]; }, '.area', 'área inválida'],
    [(c) => { c.foco_atencao = [{ area: 'saude', acao: 'medicao' }]; }, ']', 'exatamente um campo'],
    [(c) => { c.foco_atencao = [{ carta: 'carta-inexistente' }]; }, '.carta', 'não existe'],
  ];
  for (const [alterar, fim, trecho] of casos) {
    const p = validarCom((d) => alterar(d.crises.crises[idx(d, 'crise-fiscal')]));
    assert.ok(erros(p).some((x) => x.caminho.includes('foco_atencao') && x.caminho.endsWith(fim) && x.mensagem.includes(trecho)), trecho);
  }
});
