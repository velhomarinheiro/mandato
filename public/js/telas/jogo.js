// Tela do jogador: tabuleiro, painel "Sua vez" (com a mão de cartas) e diário.
import { h, limpar, anunciar, icone, iconeDoPapel } from '../dom.js';
import { conectarSala, obterCatalogo, tokenDe } from '../conexao.js';
import { PAPEIS, FASES, ETAPAS, STATUS } from '../textos.js';
import { painelTrilhas, painelAreas, painelRecursos, painelConjuntura, painelProgramas, painelDiario, rotuloPapel } from './tabuleiro.js';
import { formularioDeDecisao } from './decisoes.js';
import { relatorioDeMandato } from './relatorio.js';
import { criarCronometro, listaPresenca } from './relogio.js';

export function trilhaDeFases(faseAtual, encerrada) {
  const ordem = Object.keys(FASES);
  const i = ordem.indexOf(faseAtual);
  return h('ol', { class: 'fases', 'aria-label': 'Fases do ano' }, ordem.map((f, j) => h('li', {
    class: !encerrada && j < i ? 'feita' : null,
    'aria-current': !encerrada && f === faseAtual ? 'step' : null,
  }, icone(f.toLowerCase()), `${f.slice(1)}. ${FASES[f]}`)));
}

export function cabecalhoDaSala(sala, papelRotulo, papel = null) {
  return h('div', { class: 'sala-topo' },
    h('h1', {}, papel ? h('span', { class: 'ficha', 'data-papel': papel }, icone(iconeDoPapel(papel)), papelRotulo) : papelRotulo),
    h('span', {}, 'Sala ', h('span', { class: 'codigo' }, sala.codigo)),
    sala.status === 'em_andamento'
      ? h('span', {}, h('span', { class: 'ano' }, `Ano ${sala.ano} de 4`), ` · ${FASES[sala.fase]} · ${ETAPAS[sala.etapa] ?? sala.etapa}`)
      : h('span', { class: 'etiqueta atencao' }, STATUS[sala.status] ?? sala.status));
}

export async function telaJogo(main, codigo, papel) {
  const token = tokenDe(codigo, papel);
  if (!token) throw new Error(`Você não tem acesso ao papel ${papel} na sala ${codigo} neste navegador. Entre pela tela "Jogar".`);
  const catalogo = await obterCatalogo();
  document.title = `${PAPEIS[papel] ?? papel} · Sala ${codigo} · MANDATO`;

  const topo = h('div');
  const conexao = h('p', { class: 'ajuda', role: 'status' });
  const colunaTabuleiro = h('div');
  const painelVez = h('section', { class: 'painel', 'aria-labelledby': 'tit-vez' });
  const colunaDireita = h('div');
  const relatorio = h('div');
  const cronometro = criarCronometro();
  const presenca = h('div');
  limpar(main, topo, cronometro.el, conexao, presenca, relatorio, h('div', { class: 'layout-jogo' }, colunaTabuleiro, h('div', {}, painelVez, colunaDireita)));

  let chaveVez = null;
  let ultimo = null;
  let enviar = null;
  let conectados = [];

  const desenharPresenca = () => { if (ultimo) limpar(presenca, listaPresenca(ultimo.sala, conectados)); };

  function desenharVez(p) {
    const s = p.sala;
    const chave = `${s.status}|${s.ano}|${s.fase}|${s.etapa}|${p.menu ? 'menu' : 'espera'}|${p.minhaDecisao ? 'enviada' : ''}`;
    const mudouTurno = chave !== chaveVez;
    if (!mudouTurno) {
      // Mesma etapa: só atualiza quem falta decidir, sem apagar o que o jogador está preenchendo.
      const espera = painelVez.querySelector('[data-aguardando]');
      if (espera) espera.textContent = textoAguardando(s);
      return;
    }
    const etapaAnterior = chaveVez?.split('|').slice(0, 4).join('|');
    const novaEtapa = chave.split('|').slice(0, 4).join('|') !== etapaAnterior;
    chaveVez = chave;
    if (s.status !== 'em_andamento') {
      limpar(painelVez, h('h2', { id: 'tit-vez', tabindex: '-1' }, 'Partida encerrada'), h('p', {}, 'Veja o Relatório de Mandato acima.'));
      return;
    }
    if (p.menu) {
      limpar(painelVez,
        h('h2', { id: 'tit-vez', tabindex: '-1' }, `Sua vez: ${ETAPAS[p.menu.etapa] ?? p.menu.etapa}`),
        h('p', { class: 'ajuda', 'data-aguardando': '' }, textoAguardando(s)),
        formularioDeDecisao({ ...p, catalogo }, (d) => enviar(d)));
      if (novaEtapa && !p.minhaDecisao) {
        anunciar(`Sua vez: ${ETAPAS[p.menu.etapa] ?? p.menu.etapa}.`);
        painelVez.querySelector('h2').focus({ preventScroll: false });
      }
    } else {
      limpar(painelVez,
        h('h2', { id: 'tit-vez', tabindex: '-1' }, 'Aguardando'),
        h('p', { 'data-aguardando': '' }, textoAguardando(s)),
        h('p', { class: 'ajuda' }, 'Quando for a sua vez, o formulário aparece aqui e o leitor de tela avisa.'));
    }
  }

  function desenhar(p) {
    ultimo = p;
    const v = p.visao;
    limpar(topo, cabecalhoDaSala(p.sala, PAPEIS[papel] ?? papel, papel), trilhaDeFases(p.sala.fase, p.sala.status !== 'em_andamento'));
    cronometro.atualizar(p.sala.prazo, p.agora);
    desenharPresenca();
    limpar(colunaTabuleiro, painelTrilhas(v.trilhas, catalogo), painelAreas(v, catalogo), painelRecursos(v));
    desenharVez(p);
    limpar(colunaDireita, painelConjuntura(v, catalogo), painelProgramas(v, catalogo), painelDiario(v, catalogo));
    if (p.relatorio && !relatorio.childElementCount) {
      relatorio.append(relatorioDeMandato(p.relatorio, catalogo, { papel }));
      anunciar('A partida terminou. O Relatório de Mandato está disponível.', true);
    }
  }

  const sala = conectarSala({ codigo, token }, {
    aoReceber: desenhar,
    aoPresenca: (c) => { conectados = c; desenharPresenca(); },
    aoErro: (m) => limpar(conexao, h('span', { class: 'mensagem-erro' }, m)),
    aoEstado: (e) => limpar(conexao, e === 'conectado' ? '' : h('span', { class: 'mensagem-erro' }, 'Conexão perdida. Tentando reconectar…')),
  });
  enviar = sala.decidir;
  return () => { sala.fechar(); cronometro.parar(); ultimo = null; };
}

function textoAguardando(sala) {
  if (sala.status !== 'em_andamento') return '';
  return sala.aguardando.length ? `Aguardando: ${sala.aguardando.map(rotuloPapel).join(', ')}.` : 'Processando…';
}
