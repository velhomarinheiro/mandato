import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gerarCodigo, normalizarCodigo, ALFABETO_CODIGO, hashToken } from '../../src/server/codigo.js';
import {
  ErroDeSala, normalizarConfigPapeis, eventoDeCriacao, reconstruirSala, aplicarEvento,
  comandoEntrar, comandoDecidir, comandoForcarAvanco, avancarAutomatico, papeisAguardados, pacoteDoJogador, pacoteDoProfessor,
} from '../../src/server/sala.js';
import { DADOS } from '../helpers/fixtures.js';

function salaNova(papeis = { EXE: { controle: 'humano' } }, semente = 'sala') {
  const ev = eventoDeCriacao({ codigo: 'ABCDEF', semente, papeis, cenarioId: 'porto-esperanca', tokenProfessorHash: hashToken('prof') });
  let sala = reconstruirSala([ev], DADOS);
  const auto = avancarAutomatico(sala, DADOS);
  return { sala: auto.sala, eventos: [ev, ...auto.eventos] };
}

const aplicar = (sala, eventos) => eventos.reduce((s, e) => aplicarEvento(s, e, DADOS), sala);

test('código de sala: 6 letras, sem I nem O; normaliza o que o aluno digita', () => {
  const c = gerarCodigo();
  assert.match(c, /^[A-Z]{6}$/);
  assert.ok(![...c].some((l) => l === 'I' || l === 'O'));
  assert.equal(ALFABETO_CODIGO.length, 24);
  assert.equal(normalizarCodigo(' abc-def '), 'ABCDEF');
  assert.equal(normalizarCodigo('ABCDE'), null);
  assert.equal(normalizarCodigo('ABCDE1'), null);
  assert.equal(normalizarCodigo('ABCDEO'), null);
});

test('configuração de papéis: faltantes viram bots, perfis são validados, PAR é opcional', () => {
  const cfg = normalizarConfigPapeis({ EXE: { controle: 'humano' } });
  assert.deepEqual(Object.keys(cfg).sort(), ['CTL', 'EXE', 'LEG', 'SOC']);
  assert.equal(cfg.LEG.controle, 'bot');
  assert.throws(() => normalizarConfigPapeis({ LEG: { controle: 'bot', perfilBot: 'populista' } }), ErroDeSala);
  assert.throws(() => normalizarConfigPapeis({ XYZ: { controle: 'humano' } }), /papel desconhecido/);
  assert.equal(normalizarConfigPapeis({ PAR: { controle: 'bot' } }).PAR.perfilBot, 'oportunista');
});

test('etapas só de bots avançam sozinhas até um humano precisar decidir', () => {
  const { sala } = salaNova();
  assert.equal(sala.estado.fase, 'F2');
  assert.equal(sala.estado.etapa, 'proposta');
  assert.deepEqual(papeisAguardados(sala, DADOS), ['EXE']);
});

test('entrar: só em papel humano livre', () => {
  const { sala } = salaNova();
  const s = aplicar(sala, comandoEntrar(sala, 'EXE', { jogador: 'j-1', tokenHash: 'h' }));
  assert.equal(s.jogadores.EXE.jogador, 'j-1');
  assert.throws(() => comandoEntrar(s, 'EXE', { jogador: 'j-2', tokenHash: 'h2' }), /já está ocupado/);
  assert.throws(() => comandoEntrar(s, 'LEG', { jogador: 'j-2', tokenHash: 'h2' }), /bot/);
  assert.throws(() => comandoEntrar(s, 'PAR', { jogador: 'j-2', tokenHash: 'h2' }), /não está nesta sala/);
});

test('regra de ouro 4: o servidor valida a intenção com o motor e recusa decisão ilegal', () => {
  const { sala } = salaNova();
  assert.throws(() => comandoDecidir(sala, 'EXE', { proposta: { saude: 99 } }, DADOS), /recusada pelo motor/);
  assert.throws(() => comandoDecidir(sala, 'LEG', { opcao: 'aprovar' }, DADOS), /não decide agora/);
  assert.throws(() => comandoDecidir(sala, 'EXE', 'texto', DADOS), /objeto/);
});

test('decisão válida resolve a etapa e os bots seguem até o próximo turno humano', () => {
  const { sala } = salaNova();
  const total = sala.estado.recursos.EXE.orcamento;
  const proposta = { saude: total - 2, educacao: 1, mobilidade: 1, transparencia: 0, medicao: 0, reserva: 0 };
  const eventos = comandoDecidir(sala, 'EXE', { proposta }, DADOS);
  assert.equal(eventos[0].tipo, 'intencao_registrada');
  assert.ok(eventos.length > 1);
  const s = aplicar(sala, eventos);
  // Bots resolveram o que lhes cabia; o EXE volta a decidir (audiência pública ou execução).
  assert.ok(['F2/audiencia', 'F3/execucao'].includes(`${s.estado.fase}/${s.estado.etapa}`), `${s.estado.fase}/${s.estado.etapa}`);
  assert.deepEqual(papeisAguardados(s, DADOS), ['EXE']);
});

test('professor força o avanço: humano sem decisão fica com a opção padrão', () => {
  const { sala } = salaNova();
  const s = aplicar(sala, comandoForcarAvanco(sala, DADOS));
  assert.notEqual(`${s.estado.fase}/${s.estado.etapa}`, 'F2/proposta');
});

test('regra de ouro 7: a sala é reconstruída só dos eventos', () => {
  let { sala, eventos } = salaNova();
  for (let i = 0; i < 6 && sala.estado.status === 'em_andamento'; i++) {
    const evs = comandoForcarAvanco(sala, DADOS);
    sala = aplicar(sala, evs);
    eventos = [...eventos, ...evs];
  }
  assert.deepEqual(reconstruirSala(eventos, DADOS), sala);
});

test('regra de ouro 5: o jogador recebe só a visão do seu papel; o professor, nada oculto', () => {
  const { sala } = salaNova({ EXE: { controle: 'humano' }, SOC: { controle: 'humano' } });
  const exe = pacoteDoJogador(sala, 'EXE', DADOS);
  const soc = pacoteDoJogador(sala, 'SOC', DADOS);
  const prof = pacoteDoProfessor(sala, DADOS);
  const PROIBIDO = /oculto|confianca_civica|santo|honesto|gamer_reativo|maniaco_racional|tokenHash/;
  for (const p of [exe, soc, prof]) assert.doesNotMatch(JSON.stringify(p), PROIBIDO);
  assert.equal(exe.menu.etapa, 'proposta');
  assert.equal(soc.visao.anoCorrente.orcamento.proposta, null);
  assert.equal(prof.trilhas.valor, undefined);
});
