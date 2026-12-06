// Lobby (#/lobby): aluno entra com o código; professor cria a sala (ou alguém joga solo com bots).
import { h, limpar, novoId, icone } from '../dom.js';
import { api, guardarSessao, sessoes, esquecerSessao, obterCatalogo } from '../conexao.js';
import { PAPEIS, PERFIS_POR_PAPEL, PERFIS_BOT } from '../textos.js';

const PAPEIS_JOGO = ['EXE', 'LEG', 'CTL', 'SOC', 'PAR'];

function erroEm(el, err) {
  limpar(el, err ? h('p', { class: 'mensagem-erro', role: 'alert' }, err.message ?? err) : null);
}

function painelEntrar() {
  const idCodigo = novoId('codigo');
  const papeisCaixa = h('div', { 'aria-live': 'polite' });
  const erro = h('div');
  const campoCodigo = h('input', { id: idCodigo, name: 'codigo', autocomplete: 'off', inputmode: 'text', maxlength: '7', size: '8', 'aria-describedby': `${idCodigo}-ajuda`, style: 'text-transform: uppercase; letter-spacing: .15em; font-weight: 700' });

  async function buscarPapeis(e) {
    e?.preventDefault();
    erroEm(erro);
    limpar(papeisCaixa);
    try {
      const resumo = await api('GET', `/api/salas/${encodeURIComponent(campoCodigo.value)}`);
      const livres = Object.entries(resumo.papeis).filter(([, p]) => p.controle === 'humano' && !p.ocupado).map(([p]) => p);
      if (!livres.length) { erroEm(erro, new Error('Não há papel livre nesta sala. Fale com o professor.')); return; }
      const nomeGrupo = novoId('papel');
      limpar(papeisCaixa, h('form', { on: { submit: (ev) => entrar(ev, resumo.codigo) } },
        h('fieldset', {}, h('legend', {}, `Sala ${resumo.codigo}: escolha o papel da sua equipe`),
          livres.map((p, i) => h('label', { class: 'opcao' }, h('input', { type: 'radio', name: nomeGrupo, value: p, checked: i === 0, required: true }), PAPEIS[p]))),
        h('button', { class: 'botao', type: 'submit' }, 'Entrar no jogo')));
      papeisCaixa.querySelector('input')?.focus();
    } catch (err) { erroEm(erro, err); }
  }

  async function entrar(e, codigo) {
    e.preventDefault();
    const papel = new FormData(e.target).values().next().value;
    try {
      const { token } = await api('POST', `/api/salas/${codigo}/entrar`, { papel });
      guardarSessao({ codigo, papel, token });
      location.hash = `#/jogo/${codigo}/${papel}`;
    } catch (err) { erroEm(erro, err); }
  }

  return h('section', { class: 'painel lobby-entrar', 'aria-labelledby': 'titulo-entrar' },
    h('h2', { id: 'titulo-entrar' }, icone('chave'), 'Sou aluno: entrar numa sala'),
    h('form', { on: { submit: buscarPapeis } },
      h('div', { class: 'campo' }, h('label', { for: idCodigo }, 'Código da sala'), campoCodigo,
        h('span', { class: 'ajuda', id: `${idCodigo}-ajuda` }, '6 letras, como o professor projetou.')),
      h('button', { class: 'botao', type: 'submit' }, 'Procurar sala')),
    erro, papeisCaixa);
}

/** Seletor de minutos do cronômetro (valor vazio = sem prazo). */
function seletorMinutos(id, nome, opcoes, padrao, textoSem) {
  const sel = h('select', { id, name: nome },
    h('option', { value: '' }, textoSem),
    opcoes.map((m) => h('option', { value: String(m) }, `${m} minutos`)));
  sel.value = padrao ? String(padrao) : '';
  return sel;
}

function painelCriar(catalogo) {
  const erro = h('div');
  const linhas = PAPEIS_JOGO.map((p) => {
    const idControle = novoId(`controle-${p}`);
    const controle = h('select', { id: idControle, name: `controle-${p}` },
      p === 'PAR' ? h('option', { value: 'fora' }, 'Fora do jogo') : null,
      h('option', { value: 'humano' }, 'Equipe de alunos'),
      PERFIS_POR_PAPEL[p].map((perfil) => h('option', { value: `bot:${perfil}` }, `Bot ${PERFIS_BOT[perfil]}`)));
    controle.value = p === 'PAR' ? 'fora' : 'humano';
    return h('tr', {}, h('th', { scope: 'row' }, h('label', { for: idControle }, PAPEIS[p])), h('td', {}, controle));
  });
  const idArbitra = novoId('arbitra');
  const idPrazoEtapa = novoId('prazo-etapa');
  const idPrazoCrise = novoId('prazo-crise');
  const cron = catalogo.cronometro;
  const opcoesCrise = [...new Set([...cron.opcoesMinutos, cron.respostaCrisePadraoMinutos])].sort((x, y) => x - y);

  function lerPapeis(form) {
    const dados = new FormData(form);
    const papeis = {};
    for (const p of PAPEIS_JOGO) {
      const v = dados.get(`controle-${p}`);
      if (v === 'fora') continue;
      papeis[p] = v === 'humano' ? { controle: 'humano' } : { controle: 'bot', perfilBot: v.slice(4) };
    }
    const minutos = (v) => (v ? Number(v) : null);
    return {
      papeis,
      professorArbitra: dados.get('arbitra') === 'sim',
      cronometro: { etapaMinutos: minutos(dados.get('prazo-etapa')), respostaCriseMinutos: minutos(dados.get('prazo-crise')) },
    };
  }

  async function criar(e) {
    e.preventDefault();
    erroEm(erro);
    try {
      const corpo = lerPapeis(e.target);
      const { codigo, tokenProfessor } = await api('POST', '/api/salas', corpo);
      guardarSessao({ codigo, papel: 'professor', token: tokenProfessor });
      location.hash = `#/professor/${codigo}`;
    } catch (err) { erroEm(erro, err); }
  }

  return h('section', { class: 'painel lobby-criar', 'aria-labelledby': 'titulo-criar' },
    h('h2', { id: 'titulo-criar' }, icone('quadro'), 'Sou professor: criar uma sala'),
    h('form', { on: { submit: criar } },
      h('table', { class: 'config-papeis' }, h('caption', { class: 'visualmente-oculto' }, 'Quem joga cada papel'),
        h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Papel'), h('th', { scope: 'col' }, 'Quem joga'))), h('tbody', {}, linhas)),
      h('fieldset', {}, h('legend', {}, 'Cronômetro'),
        h('div', { class: 'campo' }, h('label', { for: idPrazoEtapa }, 'Prazo de cada etapa'),
          seletorMinutos(idPrazoEtapa, 'prazo-etapa', cron.opcoesMinutos, null, 'Sem cronômetro')),
        h('div', { class: 'campo' }, h('label', { for: idPrazoCrise }, 'Prazo para responder à crise (R-8.4)'),
          seletorMinutos(idPrazoCrise, 'prazo-crise', opcoesCrise, cron.respostaCrisePadraoMinutos, 'Sem prazo')),
        h('p', { class: 'ajuda' }, 'Esgotado o prazo, a etapa avança sozinha e quem não decidiu fica com a opção padrão (na crise, a pior). No painel, você pode dar mais tempo ou tirar o prazo da etapa.')),
      h('label', { class: 'opcao', for: idArbitra }, h('input', { type: 'checkbox', id: idArbitra, name: 'arbitra', value: 'sim' }),
        h('span', {}, 'Eu arbitro as crises (Célula Branca)', h('br'), h('span', { class: 'ajuda' }, 'O sorteio da crise espera você manter ou vetar a crise sorteada (R-8.2).'))),
      h('p', {}, h('button', { class: 'botao', type: 'submit' }, 'Criar sala'))),
    erro);
}

function painelSolo() {
  const erro = h('div');
  const idPapel = novoId('solo');
  async function jogar(e) {
    e.preventDefault();
    erroEm(erro);
    const papel = new FormData(e.target).get('papel');
    try {
      const { codigo, tokenProfessor } = await api('POST', '/api/salas', { papeis: { [papel]: { controle: 'humano' } } });
      guardarSessao({ codigo, papel: 'professor', token: tokenProfessor });
      const { token } = await api('POST', `/api/salas/${codigo}/entrar`, { papel });
      guardarSessao({ codigo, papel, token });
      location.hash = `#/jogo/${codigo}/${papel}`;
    } catch (err) { erroEm(erro, err); }
  }
  return h('section', { class: 'painel lobby-solo', 'aria-labelledby': 'titulo-solo' },
    h('h2', { id: 'titulo-solo' }, icone('robo'), 'Jogar sozinho contra bots'),
    h('p', { class: 'ajuda' }, 'Bom para conhecer as regras antes da aula. Os outros papéis são jogados por bots que explicam suas decisões no fim.'),
    h('form', { on: { submit: jogar } },
      h('div', { class: 'campo' }, h('label', { for: idPapel }, 'Seu papel'),
        h('select', { id: idPapel, name: 'papel' }, ['EXE', 'LEG', 'CTL', 'SOC'].map((p) => h('option', { value: p }, PAPEIS[p])))),
      h('button', { class: 'botao', type: 'submit' }, 'Começar partida solo')),
    erro);
}

function painelRetomar() {
  const lista = sessoes();
  if (!lista.length) return null;
  return h('section', { class: 'painel lobby-retomar', 'aria-labelledby': 'titulo-retomar' },
    h('h2', { id: 'titulo-retomar' }, icone('voltar'), 'Voltar a uma sala'),
    h('ul', {}, lista.map((s) => h('li', {},
      h('a', { href: s.papel === 'professor' ? `#/professor/${s.codigo}` : `#/jogo/${s.codigo}/${s.papel}` },
        `Sala ${s.codigo}: ${s.papel === 'professor' ? 'painel do professor' : PAPEIS[s.papel]}`), ' ',
      h('button', { class: 'botao secundario', type: 'button', 'aria-label': `Esquecer sala ${s.codigo} (${s.papel})`, on: { click: (e) => { esquecerSessao(s.codigo, s.papel); e.target.closest('li').remove(); } } }, 'Esquecer')))));
}

export async function telaInicio(main) {
  document.title = 'Jogar · MANDATO';
  const catalogo = await obterCatalogo();
  limpar(main,
    h('div', { class: 'lobby-cabecalho' },
      h('h1', {}, 'Escolha como jogar'),
      h('p', {}, 'Entre na sala da sua turma com o código, crie uma sala para a aula ou treine sozinho contra bots. Primeira vez? ', h('a', { href: '#/como-jogar' }, 'Veja como se joga'), '.')),
    h('div', { class: 'inicio' }, painelEntrar(), painelCriar(catalogo), painelSolo(), painelRetomar()));
  main.querySelector('input')?.focus();
  return null;
}
