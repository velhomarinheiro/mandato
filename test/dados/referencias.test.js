// Leituras de referência (data/referencias.json): coerência com o livro de regras e com cartas e crises.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { validarLeituras, validarDados, TENSOES_DE_LEITURA } from '../../src/dados/validar.js';
import { carregarReferencias } from '../../src/dados/carregar.js';
import referenciasJson from '../../data/referencias.json' with { type: 'json' };
import programasJson from '../../data/cartas/programas.json' with { type: 'json' };
import crisesJson from '../../data/crises.json' with { type: 'json' };
import cenarioJson from '../../data/cenarios/porto-esperanca.json' with { type: 'json' };

const copia = (x) => structuredClone(x);
const erros = (problemas) => problemas.filter((p) => p.nivel === 'erro');

/** Linhas "*Base: …*" do livro, cada uma atribuída à última regra R-x.y aberta antes dela. */
async function basesDoLivro() {
  const linhas = (await readFile(new URL('../../docs/regras-v1.md', import.meta.url), 'utf8')).split('\n');
  const bases = new Map();
  let regra = null;
  for (const linha of linhas) {
    if (/^## /.test(linha)) regra = null;
    const cab = linha.match(/^\*\*(R-\d+\.\d+)/);
    if (cab) regra = cab[1];
    const base = linha.match(/\*Base: ([^*]+)\*/);
    if (base && regra) bases.set(regra, `${bases.get(regra) ?? ''} ${base[1]}`.trim());
  }
  return bases;
}

const primeiraPalavra = (curta) => curta.split(/[ ,(;]/)[0];

test('as leituras de referência são válidas', () => {
  assert.deepEqual(erros(validarLeituras(referenciasJson, programasJson, crisesJson)), []);
});

test('cada regra com linha Base no livro tem leituras, e só elas', async () => {
  const bases = await basesDoLivro();
  assert.ok(bases.size >= 25, `esperava as linhas Base do livro, achei ${bases.size}`);
  assert.deepEqual(Object.keys(referenciasJson.regras).sort(), [...bases.keys()].sort());
});

test('as obras de cada regra aparecem na linha Base dessa regra', async () => {
  const bases = await basesDoLivro();
  const porId = new Map(referenciasJson.obras.map((o) => [o.id, o]));
  for (const [regra, ids] of Object.entries(referenciasJson.regras)) {
    for (const id of ids) {
      const palavra = primeiraPalavra(porId.get(id).curta).toLowerCase();
      assert.ok(bases.get(regra).toLowerCase().includes(palavra), `${regra}: "${porId.get(id).curta}" não aparece em "${bases.get(regra)}"`);
    }
  }
});

test('toda carta e toda crise tem ao menos uma leitura, própria ou da regra do tipo', () => {
  const regras = referenciasJson.regras;
  for (const carta of programasJson.cartas) {
    // R-6.11 vale para toda carta (setor e forma de contratação); R-6.8 para a coprodução.
    const herdadas = [...regras['R-6.11'], ...(carta.tipo === 'coproducao' ? regras['R-6.8'] : [])];
    assert.ok(carta.referencias.length + herdadas.length > 0, carta.id);
  }
  for (const crise of crisesJson.crises) assert.ok(crise.referencias.length > 0, crise.id);
});

test('toda obra é citada em alguma regra, carta ou crise', () => {
  const citadas = new Set([
    ...Object.values(referenciasJson.regras).flat(),
    ...programasJson.cartas.flatMap((c) => c.referencias),
    ...crisesJson.crises.flatMap((c) => c.referencias),
  ]);
  for (const obra of referenciasJson.obras) assert.ok(citadas.has(obra.id), obra.id);
});

test('o validador recusa obra inexistente, id repetido e tensão inválida', () => {
  const refs = copia(referenciasJson);
  refs.regras['R-3.4'].push('fulano-2099');
  refs.obras.push({ ...refs.obras[0] });
  refs.obras[1].tensao = 'outra';
  const cartas = copia(programasJson);
  cartas.cartas[0].referencias = ['sicrano-1900'];
  const problemas = erros(validarLeituras(refs, cartas, crisesJson));
  assert.ok(problemas.some((p) => p.caminho === 'regras.R-3.4[2]' && p.mensagem.includes('fulano-2099')));
  assert.ok(problemas.some((p) => p.mensagem.includes('id repetido')));
  assert.ok(problemas.some((p) => p.caminho === 'obras[1].tensao' && p.mensagem.includes(TENSOES_DE_LEITURA.join(', '))));
  assert.ok(problemas.some((p) => p.arquivo === 'cartas/programas.json' && p.caminho === 'cartas[0].referencias[0]'));
});

test('validarDados inclui as leituras quando elas vêm no pacote', () => {
  const refs = copia(referenciasJson);
  refs.regras['R-7.6'] = ['inexistente'];
  const problemas = validarDados({ cenario: cenarioJson, programas: programasJson, crises: crisesJson, referencias: refs });
  assert.ok(erros(problemas).some((p) => p.arquivo === 'referencias.json'));
});

test('carregarReferencias entrega obras e regras', async () => {
  const r = await carregarReferencias();
  assert.equal(r.obras.length, referenciasJson.obras.length);
  assert.deepEqual(r.regras, referenciasJson.regras);
});
