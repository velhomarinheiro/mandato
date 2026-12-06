// Serviço de salas: une repositório de eventos, cache em memória e comandos puros de sala.js.
// Cada sala processa um comando por vez (fila por sala). O cache é descartável: após reinício,
// a sala é refeita dos eventos guardados no primeiro acesso.
import { gerarCodigo, gerarToken, hashToken, gerarIdAnonimo, normalizarCodigo } from './codigo.js';
import {
  ErroDeSala, aplicarEvento, reconstruirSala, eventoDeCriacao,
  comandoEntrar, comandoDecidir, comandoForcarAvanco, avancarAutomatico,
  comandoPrazoEsgotado, comandoAjustarPrazo, prazoDaEtapa,
  pacoteDoJogador, pacoteDoProfessor, resumoDaSala,
} from './sala.js';

/** Relógio real. Nos testes, um relógio falso controla o tempo. */
export const RELOGIO_DO_SISTEMA = Object.freeze({
  agora: () => Date.now(),
  agendar: (fn, ms) => {
    const t = setTimeout(fn, Math.min(ms, 2 ** 31 - 1));
    t.unref?.();
    return t;
  },
  cancelar: (t) => clearTimeout(t),
});

import { PARAMETROS } from '../engine/parametros.js';

const TENTATIVAS_DE_CODIGO = 20;

export function criarServico({ repositorio, dados, referencias = { obras: [], regras: {} }, gerar = {}, relogio = RELOGIO_DO_SISTEMA, registrarErro = (err) => console.error(err) }) {
  const novoCodigo = gerar.codigo ?? gerarCodigo;
  const novoToken = gerar.token ?? gerarToken;
  const novaSemente = gerar.semente ?? (() => gerarToken().slice(0, 12));
  const cache = new Map();
  const filas = new Map();
  const ouvintes = new Set();
  const alarmes = new Map();

  /** Carimba cada evento com o instante do servidor (o relógio das etapas é refeito a partir dele). */
  const carimbar = (eventos) => {
    const em = relogio.agora();
    return eventos.map((ev) => ({ ...ev, dados: { ...ev.dados, em } }));
  };

  /** Arma (ou desarma) o alarme do prazo da etapa atual da sala. */
  function reagendar(sala) {
    const codigo = sala.codigo;
    if (alarmes.has(codigo)) relogio.cancelar(alarmes.get(codigo));
    alarmes.delete(codigo);
    const prazo = prazoDaEtapa(sala, dados);
    if (!prazo) return;
    alarmes.set(codigo, relogio.agendar(() => prazoEsgotado(codigo), Math.max(0, prazo.ate - relogio.agora())));
  }

  /** Prazo esgotado: resolve a etapa com o que houver; se o prazo mudou nesse meio-tempo, só reagenda. */
  function prazoEsgotado(codigo) {
    alarmes.delete(codigo);
    return emFila(codigo, async () => {
      const sala = await obterSala(codigo);
      const eventos = comandoPrazoEsgotado(sala, dados, relogio.agora());
      if (eventos.length) await gravar(sala, eventos);
      else reagendar(sala);
    }).catch(registrarErro);
  }

  /** Executa `fn` em fila para a sala, um comando por vez. */
  function emFila(codigo, fn) {
    const anterior = filas.get(codigo) ?? Promise.resolve();
    const atual = anterior.then(fn, fn);
    filas.set(codigo, atual.catch(() => {}));
    return atual;
  }

  async function obterSala(codigoBruto) {
    const codigo = normalizarCodigo(codigoBruto);
    if (!codigo) throw new ErroDeSala('código de sala inválido: são 6 letras', 'nao_encontrado');
    if (cache.has(codigo)) return cache.get(codigo);
    const eventos = await repositorio.carregar(codigo);
    if (!eventos) throw new ErroDeSala(`sala ${codigo} não encontrada`, 'nao_encontrado');
    const sala = reconstruirSala(eventos, dados);
    cache.set(codigo, sala);
    reagendar(sala); // após reinício, o prazo volta a correr (ou se esgota de imediato)
    return sala;
  }

  /** Persiste os eventos e só então os aplica ao cache (o banco é a fonte da verdade). */
  async function gravar(sala, eventosSemHora) {
    if (!eventosSemHora.length) return sala;
    const eventos = carimbar(eventosSemHora);
    await repositorio.anexar(sala.codigo, sala.seq, eventos);
    const nova = eventos.reduce((s, ev) => aplicarEvento(s, ev, dados), sala);
    cache.set(sala.codigo, nova);
    reagendar(nova);
    for (const fn of ouvintes) fn(nova.codigo);
    return nova;
  }

  function papelDoToken(sala, token) {
    if (!token) return null;
    const h = hashToken(token);
    if (sala.professor.tokenHash === h) return 'professor';
    return Object.entries(sala.jogadores).find(([, j]) => j.tokenHash === h)?.[0] ?? null;
  }

  async function exigirPapel(codigo, token) {
    const sala = await obterSala(codigo);
    const papel = papelDoToken(sala, token);
    if (!papel) throw new ErroDeSala('credencial inválida para esta sala', 'nao_autorizado');
    return { sala, papel };
  }

  return {
    /** Cria a sala; devolve o código e a credencial do professor. Etapas só de bots já avançam. */
    async criarSala({ papeis, semente, professorArbitra = false, cronometro } = {}) {
      const tokenProfessor = novoToken();
      for (let i = 0; i < TENTATIVAS_DE_CODIGO; i++) {
        const codigo = novoCodigo();
        const [ev] = carimbar([eventoDeCriacao({ codigo, semente: semente ?? novaSemente(), papeis, cenarioId: dados.cenario.id, tokenProfessorHash: hashToken(tokenProfessor), professorArbitra, cronometro })]);
        if (!(await repositorio.criarSala(codigo, ev))) continue;
        let sala = aplicarEvento({ codigo: null, config: null, estado: null, jogadores: {}, professor: null, intencoes: {}, seq: 0 }, ev, dados);
        cache.set(codigo, sala);
        sala = await emFila(codigo, () => gravar(sala, avancarAutomatico(sala, dados).eventos));
        return { codigo, tokenProfessor };
      }
      throw new Error('não foi possível gerar um código de sala livre');
    },

    /** Componentes públicos do jogo (cartas, crises, áreas): o que estaria impresso na caixa. */
    catalogo() {
      const c = dados.cenario;
      return {
        // Só o que todo papel vê no início: sem valor real, risco de integridade, confiança cívica ou passivos.
        cenario: {
          id: c.id, nome: c.nome, descricao: c.descricao, anos: c.anos, areas: c.areas,
          trilhas_iniciais: Object.fromEntries(PARAMETROS.TRILHAS_VISIVEIS.map((t) => [t, c.trilhas_iniciais[t]])),
        },
        cronometro: { opcoesMinutos: PARAMETROS.PRAZO_ETAPA_OPCOES_MINUTOS, respostaCrisePadraoMinutos: PARAMETROS.PRAZO_RESPOSTA_CRISE_MINUTOS },
        cartas: dados.cartas.map(({ id, nome, area, custo_orcamento, custo_capacidade, entregas_base, efeito_valor, risco, tipo, setor, contratado, exige_soc, efeitos_extras, incentivo_gaming, prevencao, na_vida_real, referencias: refs }) => ({
          id, nome, area, custo_orcamento, custo_capacidade, entregas_base, efeito_valor, risco, tipo, setor, contratado: contratado ?? null, exige_soc, efeitos_extras, incentivo_gaming: incentivo_gaming ?? 0, prevencao: prevencao ?? null, na_vida_real, referencias: refs ?? [],
        })),
        crises: dados.crises.map(({ id, nome, papel_atingido, respostas, resposta_padrao, foco_atencao, referencias: refs }) => ({
          id, nome, papel_atingido, resposta_padrao, foco_atencao: foco_atencao ?? null, referencias: refs ?? [], respostas: respostas.map(({ id: rid, texto, efeito }) => ({ id: rid, texto, efeito })),
        })),
        // Leituras de referência: informação didática pública, como a bibliografia impressa no manual.
        referencias: { obras: referencias.obras, regras: referencias.regras },
      };
    },

    async resumo(codigo) {
      return resumoDaSala(await obterSala(codigo), dados);
    },

    /** Ocupa um papel humano; devolve a credencial do jogador (identificador anônimo). */
    async entrar(codigo, papel) {
      const sala0 = await obterSala(codigo);
      return emFila(sala0.codigo, async () => {
        const sala = await obterSala(sala0.codigo);
        const token = novoToken();
        await gravar(sala, comandoEntrar(sala, papel, { jogador: gerarIdAnonimo(), tokenHash: hashToken(token) }));
        return { token, papel };
      });
    },

    async decidir(codigo, token, decisao) {
      const { sala: sala0, papel } = await exigirPapel(codigo, token);
      // O professor só decide como árbitro (veto de crise, R-8.2), e só se a sala foi criada assim.
      if (papel === 'professor' && !sala0.config.professorArbitra) throw new ErroDeSala('o professor não decide pelos papéis', 'conflito');
      const papelDecisor = papel === 'professor' ? 'ARB' : papel;
      return emFila(sala0.codigo, async () => {
        const sala = await obterSala(sala0.codigo);
        const nova = await gravar(sala, comandoDecidir(sala, papelDecisor, decisao, dados));
        return papel === 'professor' ? pacoteDoProfessor(nova, dados) : pacoteDoJogador(nova, papel, dados);
      });
    },

    async forcarAvanco(codigo, token) {
      const { sala: sala0, papel } = await exigirPapel(codigo, token);
      if (papel !== 'professor') throw new ErroDeSala('só o professor pode forçar o avanço', 'nao_autorizado');
      return emFila(sala0.codigo, async () => {
        const sala = await obterSala(sala0.codigo);
        return pacoteDoProfessor(await gravar(sala, comandoForcarAvanco(sala, dados)), dados);
      });
    },

    /** Professor: acrescenta minutos ao prazo da etapa ({ acrescimoMinutos }) ou o tira ({ semPrazo: true }). */
    async ajustarPrazo(codigo, token, ajuste) {
      const { sala: sala0, papel } = await exigirPapel(codigo, token);
      if (papel !== 'professor') throw new ErroDeSala('só o professor pode mudar o prazo', 'nao_autorizado');
      return emFila(sala0.codigo, async () => {
        const sala = await obterSala(sala0.codigo);
        return pacoteDoProfessor(await gravar(sala, comandoAjustarPrazo(sala, dados, ajuste ?? {})), dados);
      });
    },

    /** Pacote da visão de quem tem a credencial (jogador ou professor). */
    async pacote(codigo, token) {
      const { sala, papel } = await exigirPapel(codigo, token);
      const pacote = papel === 'professor' ? pacoteDoProfessor(sala, dados) : pacoteDoJogador(sala, papel, dados);
      return { ...pacote, agora: relogio.agora() }; // o navegador acerta o cronômetro pelo relógio do servidor
    },

    async identificar(codigo, token) {
      const { sala, papel } = await exigirPapel(codigo, token);
      return { codigo: sala.codigo, papel };
    },

    /** Avisa `fn(codigo)` a cada mudança de sala (o Socket.IO reenvia as visões). */
    aoMudar(fn) {
      ouvintes.add(fn);
      return () => ouvintes.delete(fn);
    },

    /** Só para testes e diagnóstico: esquece o cache, como num reinício. */
    esquecerCache() {
      for (const t of alarmes.values()) relogio.cancelar(t);
      alarmes.clear();
      cache.clear();
    },

    /** Desarma todos os alarmes (encerramento do servidor e testes). */
    encerrar() {
      for (const t of alarmes.values()) relogio.cancelar(t);
      alarmes.clear();
    },

    /** Só para testes: a sala completa (inclui estado oculto; nunca enviar ao navegador). */
    async salaInterna(codigo) {
      return obterSala(codigo);
    },
  };
}
