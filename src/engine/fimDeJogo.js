// Derrota coletiva (R-9.3), fim do ano 4 (R-9.4) e condição coletiva (R-9.5).
import { PARAMETROS } from './parametros.js';
import { aplicarDeltaNaCopia } from './trilhas.js';
import { registrarNaCopia } from './log.js';
import { calcularPontuacao, vencedores } from './pontuacao.js';

const TRILHAS_DE_DERROTA = ['legitimidade', 'fiscal'];

/** R-9.3: se legitimidade ou fiscal chegarem a 0, a partida termina e todos perdem. */
export function verificarDerrotaColetiva(estado) {
  const zeradas = TRILHAS_DE_DERROTA.filter((t) => estado.trilhas[t] <= PARAMETROS.TRILHA_MIN);
  if (zeradas.length === 0 || estado.status === 'derrota_coletiva') return estado;
  const novo = structuredClone(estado);
  novo.status = 'derrota_coletiva';
  // Todos perdem; a pontuação fica registrada só para o debriefing.
  novo.resultado = { motivo: 'derrota_coletiva', trilhas: zeradas, vencedores: [], pontuacao: calcularPontuacao(novo) };
  registrarNaCopia(novo, 'derrota_coletiva', { trilhas: zeradas });
  return novo;
}

/** R-9.5: nenhuma equipe vence com trilha visível abaixo de 3 ou com desequilíbrio maior que 4. */
export function avaliarCondicaoColetiva(trilhas) {
  const motivos = [];
  for (const t of PARAMETROS.TRILHAS_VISIVEIS) {
    if (trilhas[t] < PARAMETROS.LIMIAR_TRILHA_VITORIA_COLETIVA) {
      motivos.push({ tipo: 'trilha_baixa', trilha: t, valor: trilhas[t] });
    }
  }
  const valores = Object.values(trilhas.valor);
  const mediaValor = valores.reduce((s, v) => s + v, 0) / valores.length;
  const trio = [mediaValor, trilhas.legitimidade, trilhas.capacidade];
  const diferenca = Math.max(...trio) - Math.min(...trio);
  if (diferenca > PARAMETROS.DIFERENCA_MAXIMA_EQUILIBRIO) motivos.push({ tipo: 'desequilibrio', diferenca });
  return { vitoriaPossivel: motivos.length === 0, motivos };
}

/** R-9.4 passo 1: revela riscos ocultos não detectados e passivos ocultos. Altera a cópia recebida. */
function revelarRiscosNaCopia(copia) {
  const naoDetectados = copia.oculto.riscos.filter((r) => !r.detectado);
  const declaracoes = naoDetectados.filter((r) => r.tipo === 'declaracao_a_maior');
  const gaming = naoDetectados.filter((r) => r.tipo === 'gaming');
  const irregularidades = naoDetectados.filter((r) => r.tipo === 'irregularidade');
  const passivos = copia.oculto.passivos.filter((p) => !p.revelado);

  for (let i = 0; i < declaracoes.length; i++) aplicarDeltaNaCopia(copia, 'legitimidade', -1);
  for (const p of passivos) aplicarDeltaNaCopia(copia, 'fiscal', -p.valor);
  copia.oculto.passivos = copia.oculto.passivos.map((p) => ({ ...p, revelado: true }));

  registrarNaCopia(copia, 'riscos_revelados', { declaracoes_a_maior: declaracoes, passivos, gaming, irregularidades });
}

/** R-9.4: fim do ano 4: revelações, eleição, pontuação por papel (R-10) e condição coletiva (R-9.5). */
export function encerrarMandato(estado, cenario) {
  if (estado.ano !== cenario.anos || estado.fase !== 'F6') {
    throw new RangeError('encerrar o mandato só na F6 do último ano');
  }
  if (estado.status !== 'em_andamento') throw new RangeError('partida não está em andamento');

  const copia = structuredClone(estado);
  revelarRiscosNaCopia(copia);

  const aposRevelacao = verificarDerrotaColetiva(copia);
  if (aposRevelacao.status === 'derrota_coletiva') return aposRevelacao;

  const reeleito = copia.trilhas.legitimidade >= PARAMETROS.LIMIAR_REELEICAO;
  registrarNaCopia(copia, 'eleicao', { reeleito, legitimidade: copia.trilhas.legitimidade });

  const coletiva = avaliarCondicaoColetiva(copia.trilhas);
  const pontuacao = calcularPontuacao(copia, { reeleito });
  copia.status = 'encerrada';
  copia.resultado = {
    motivo: 'fim_do_mandato',
    reeleito,
    vitoriaColetivaPossivel: coletiva.vitoriaPossivel,
    motivosSemVitoria: coletiva.motivos,
    pontuacao,
    vencedores: vencedores(pontuacao, coletiva.vitoriaPossivel),
  };
  registrarNaCopia(copia, 'mandato_encerrado', copia.resultado);
  return copia;
}
