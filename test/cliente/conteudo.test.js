// Textos da apresentação: cobrem os papéis e as fases com os mesmos códigos do jogo e citam as regras certas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PAPEIS_APRESENTACAO, FASES_APRESENTACAO, TENSOES, OBJETIVOS, PROFESSORES, SOBRE } from '../../public/js/conteudo.js';
import { PAPEIS, FASES } from '../../public/js/textos.js';
import { PARAMETROS } from '../../src/engine/parametros.js';
import { DADOS } from '../helpers/fixtures.js';

const livro = readFileSync(new URL('../../docs/regras-v1.md', import.meta.url), 'utf8');
const sprite = readFileSync(new URL('../../public/img/icones.svg', import.meta.url), 'utf8');
const temIcone = (nome) => sprite.includes(`<symbol id="${nome}"`);

test('apresentação: os cinco papéis do jogo, na ordem, cada um com ícone, missão, recursos e pontuação', () => {
  assert.deepEqual(PAPEIS_APRESENTACAO.map((p) => p.papel), [...PARAMETROS.PAPEIS_OBRIGATORIOS, ...PARAMETROS.PAPEIS_OPCIONAIS]);
  for (const p of PAPEIS_APRESENTACAO) {
    assert.ok(PAPEIS[p.papel].startsWith(p.nome), `${p.papel}: o nome bate com textos.js`);
    assert.ok(p.missao && p.recursos && p.pontua, p.papel);
    assert.ok(temIcone(p.papel.toLowerCase()), `ícone do ${p.papel}`);
  }
});

test('apresentação: as seis fases do ano, F1 a F6, com os nomes do jogo e um ícone cada (R-2.1)', () => {
  assert.deepEqual(FASES_APRESENTACAO.map((f) => f.fase), Object.keys(FASES));
  for (const f of FASES_APRESENTACAO) {
    assert.equal(f.nome, FASES[f.fase]);
    assert.ok(temIcone(f.fase.toLowerCase()), `ícone da ${f.fase}`);
  }
});

test('apresentação: as três tensões citam regras que existem no livro', () => {
  assert.equal(TENSOES.length, 3);
  for (const t of TENSOES) {
    for (const r of t.regras.split(', ')) assert.match(livro, new RegExp(`\\*\\*${r.replace('.', '\\.')} `), `${r} não está no livro`);
    assert.ok(t.base.length > 0);
  }
});

test('apresentação: números citados batem com o cenário e os parâmetros', () => {
  assert.equal(DADOS.cenario.anos, 4);
  assert.equal(DADOS.crises.length, 10);
  assert.equal(PARAMETROS.LIMIAR_PRESSAO_CONTROLE, 3); // "três ou mais auditorias" na tensão do controle
  assert.match(TENSOES[2].noJogo, /três ou mais/);
  assert.equal(OBJETIVOS.length, 3);
  assert.match(PROFESSORES.preparar.join(' '), /6 letras/);
  assert.match(SOBRE.versao, /1\.1/);
  for (const o of OBJETIVOS) assert.ok(temIcone(o.icone), o.icone);
});
