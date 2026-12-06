// Painel do professor: código para projetar, quem joga cada papel, andamento, trilhas públicas,
// veto de crise (se escolhido), forçar avanço e, ao fim, o Relatório de Mandato.
import { h, limpar, anunciar } from '../dom.js';
import { conectarSala, obterCatalogo, tokenDe } from '../conexao.js';
import { PAPEIS, PERFIS_BOT, TRILHAS, AREAS, ETAPAS } from '../textos.js';
import { painelTrilhas } from './tabuleiro.js';
import { formularioDeDecisao } from './decisoes.js';
import { relatorioDeMandato } from './relatorio.js';
import { cabecalhoDaSala, trilhaDeFases } from './jogo.js';
import { criarCronometro, rotuloConexao } from './relogio.js';
import { situacaoDaConexao } from '../tempo.js';

export async function telaProfessor(main, codigo) {
  const token = tokenDe(codigo, 'professor');
  if (!token) throw new Error(`Este navegador não tem a credencial de professor da sala ${codigo}.`);
  const catalogo = await obterCatalogo();
  document.title = `Professor · Sala ${codigo} · MANDATO`;

  const topo = h('div');
  const conexao = h('p', { class: 'ajuda', role: 'status' });
  const codigoPainel = h('section', { class: 'painel', 'aria-labelledby': 'tit-codigo' },
    h('h2', { id: 'tit-codigo' }, 'Código da sala'),
    h('p', { class: 'codigo-grande', 'aria-label': `Código: ${[...codigo].join(' ')}` }, codigo),
    h('p', {}, `Os alunos abrem ${location.origin} e digitam este código.`));
  const papeis = h('section', { class: 'painel', 'aria-labelledby': 'tit-papeis' });
  const controle = h('section', { class: 'painel', 'aria-labelledby': 'tit-controle' });
  const trilhas = h('div');
  const historico = h('div');
  const relatorio = h('div');
  const cronometro = criarCronometro();
  const prazoControles = h('div');
  limpar(main, topo, cronometro.el, conexao, relatorio, h('div', { class: 'grade-2' }, h('div', {}, codigoPainel, papeis, controle), h('div', {}, trilhas, historico)));

  let sala = null;
  let chaveMenu = null;
  let chavePrazo = null;
  let ultimo = null;
  let conectados = [];

  function desenharEquipes(s) {
    limpar(papeis, h('h2', { id: 'tit-papeis' }, 'Equipes'),
      h('table', {}, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Papel'), h('th', { scope: 'col' }, 'Quem joga'), h('th', { scope: 'col' }, 'Conexão'), h('th', { scope: 'col' }, 'Situação'))),
        h('tbody', {}, Object.entries(s.papeis).map(([papel, info]) => h('tr', {},
          h('th', { scope: 'row' }, PAPEIS[papel]),
          h('td', {}, info.controle === 'bot' ? `Bot ${PERFIS_BOT[info.perfilBot] ?? info.perfilBot}` : info.ocupado ? 'Equipe de alunos' : 'Aguardando a equipe entrar'),
          h('td', {}, rotuloConexao(situacaoDaConexao(info, papel, conectados))),
          h('td', {}, s.aguardando.includes(papel) ? h('span', { class: 'etiqueta atencao' }, 'decidindo') : '—'))))));
  }

  /** Botões do cronômetro: refeitos só quando o prazo aparece ou some (não roubam o foco a cada visão). */
  function desenharPrazo(s, chaveEtapa) {
    const chave = `${chaveEtapa}|${s.prazo ? 'com' : 'sem'}`;
    if (chave === chavePrazo) return;
    chavePrazo = chave;
    if (!s.prazo) {
      const c = s.cronometro;
      const partes = [c?.etapaMinutos ? `${c.etapaMinutos} min por etapa` : 'etapas sem prazo', c?.respostaCriseMinutos ? `${c.respostaCriseMinutos} min para responder à crise` : 'resposta à crise sem prazo'];
      limpar(prazoControles, h('p', { class: 'ajuda' }, `Cronômetro desta sala: ${partes.join('; ')}.`));
      return;
    }
    const msg = h('div', { role: 'status' });
    const acao = (rotulo, ajuste, ok) => h('button', { class: 'botao secundario', type: 'button', on: { click: async () => {
      try { await sala.ajustarPrazo(ajuste); limpar(msg, h('p', { class: 'mensagem-ok' }, ok)); } catch (err) { limpar(msg, h('p', { class: 'mensagem-erro' }, err.message)); }
    } } }, rotulo);
    limpar(prazoControles, h('h3', {}, 'Cronômetro'),
      h('p', { class: 'acoes-prazo' }, acao('Mais 2 minutos', { acrescimoMinutos: 2 }, 'Prazo estendido em 2 minutos.'), ' ',
        acao('Tirar o prazo desta etapa', { semPrazo: true }, 'Esta etapa ficou sem prazo.')),
      h('p', { class: 'ajuda' }, 'Quando o prazo acaba, a etapa avança sozinha: quem não decidiu fica com a opção padrão (na crise, a pior, R-8.4).'),
      msg);
  }

  function desenhar(p) {
    const s = p.sala;
    ultimo = p;
    limpar(topo, cabecalhoDaSala(s, 'Painel do professor'), trilhaDeFases(s.fase, s.status !== 'em_andamento'));
    cronometro.atualizar(s.prazo, p.agora);
    desenharEquipes(s);

    const chave = `${s.status}|${s.ano}|${s.fase}|${s.etapa}|${p.menu ? 'menu' : ''}|${p.minhaDecisao ? 'enviada' : ''}`;
    if (chave !== chaveMenu) {
      chaveMenu = chave;
      const filhos = [h('h2', { id: 'tit-controle' }, 'Condução da partida')];
      if (s.status === 'em_andamento') {
        filhos.push(h('p', {}, `Etapa: ${ETAPAS[s.etapa] ?? s.etapa}. ${s.aguardando.length ? `Aguardando: ${s.aguardando.map((x) => (x === 'ARB' ? 'você (Célula Branca)' : PAPEIS[x])).join(', ')}.` : ''}`));
        if (p.menu) {
          filhos.push(h('h3', {}, 'Célula Branca: arbitragem da crise'), formularioDeDecisao({ ...p, visao: {}, catalogo }, (d) => sala.decidir(d)));
          anunciar('A crise do ano foi sorteada: decida se mantém ou veta.');
        }
        filhos.push(prazoControles);
        const msg = h('div', { role: 'status' });
        filhos.push(h('p', {}, h('button', { class: 'botao perigo', type: 'button', on: { click: async () => {
          if (!confirm('Forçar o avanço? Quem ainda não decidiu fica com a opção padrão.')) return;
          try { await sala.avancar(); limpar(msg, h('p', { class: 'mensagem-ok' }, 'Etapa avançada.')); } catch (err) { limpar(msg, h('p', { class: 'mensagem-erro' }, err.message)); }
        } } }, 'Forçar avanço da etapa')), h('p', { class: 'ajuda' }, 'Use quando uma equipe demorar demais: quem não decidiu fica com a opção padrão do motor.'), msg);
      } else {
        filhos.push(h('p', {}, 'A partida terminou.'));
      }
      chavePrazo = null; // o bloco do cronômetro foi reinserido: redesenha
      limpar(controle, filhos);
    }
    if (s.status === 'em_andamento') desenharPrazo(s, chave);

    limpar(trilhas, painelTrilhas(p.trilhas, catalogo));
    if (p.historico?.length) {
      limpar(historico, h('section', { class: 'painel', 'aria-labelledby': 'tit-hist' }, h('h2', { id: 'tit-hist' }, 'Ano a ano (público)'),
        h('div', { style: 'overflow-x:auto' }, h('table', {},
          h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Ano'), Object.keys(p.historico[0].trilhas).map((t) => h('th', { scope: 'col', class: 'num' }, TRILHAS[t])), Object.keys(AREAS).map((a) => h('th', { scope: 'col', class: 'num' }, `Indicador ${AREAS[a]}`)))),
          h('tbody', {}, p.historico.map((ano) => h('tr', {}, h('th', { scope: 'row' }, ano.ano),
            Object.values(ano.trilhas).map((v) => h('td', { class: 'num' }, v)), Object.keys(AREAS).map((a) => h('td', { class: 'num' }, ano.indicadores[a])))))))));
    }
    if (p.relatorio && !relatorio.childElementCount) relatorio.append(relatorioDeMandato(p.relatorio, catalogo));
  }

  sala = conectarSala({ codigo, token }, {
    aoReceber: desenhar,
    aoPresenca: (c) => { conectados = c; if (ultimo) desenharEquipes(ultimo.sala); },
    aoErro: (m) => limpar(conexao, h('span', { class: 'mensagem-erro' }, m)),
    aoEstado: (e) => limpar(conexao, e === 'conectado' ? '' : h('span', { class: 'mensagem-erro' }, 'Conexão perdida. Tentando reconectar…')),
  });
  return () => { sala.fechar(); cronometro.parar(); };
}
