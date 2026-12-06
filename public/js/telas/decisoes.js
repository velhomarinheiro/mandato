// Formulários de decisão: um por etapa e papel, montados a partir do menu de ações legais do motor.
// Cada formulário começa numa decisão válida (a opção padrão), para que "Enviar" sempre funcione.
import { h, limpar, novoId, anunciar, icone, iconeDaArea } from '../dom.js';
import {
  AREAS, ENVELOPES, AJUDA_ENVELOPES, REGIMES, PUBLICACOES, TIPOS_CARTA, SETORES, CONTRATADOS, TIPOS_RISCO, ORIGENS, PAPEIS_CURTOS, CARGOS, FORMAS_NOMEACAO, descreverEfeito, plural, TRILHAS,
} from '../textos.js';
import { somaProposta, problemaDaProposta, resumoDaMao, motivoIndisponivel, fonteSugerida } from '../regrasCliente.js';
import { nomeCarta, nomeCrise } from './tabuleiro.js';
import { botaoLeituras } from './botaoLeituras.js';
import { regrasDaCarta } from '../leituras.js';

// ---------- peças reutilizáveis ----------

function grupoRadio(legenda, nome, opcoes, inicial, ajuda) {
  return h('fieldset', {}, h('legend', {}, legenda), ajuda ? h('p', { class: 'ajuda' }, ajuda) : null,
    opcoes.map((o) => h('label', { class: 'opcao' },
      h('input', { type: 'radio', name: nome, value: o.valor, checked: o.valor === inicial, disabled: o.desativado }),
      h('span', {}, o.rotulo, o.ajuda ? h('span', { class: 'ajuda', style: 'display:block' }, o.ajuda) : null))));
}

/** Caixas de seleção com teto: ao atingir `maximo`, as demais ficam desativadas (e isso é anunciado). */
function grupoCaixas(legenda, nome, opcoes, maximo, ajuda) {
  const status = h('p', { class: 'ajuda', 'aria-live': 'polite' });
  const fs = h('fieldset', {}, h('legend', {}, legenda), ajuda ? h('p', { class: 'ajuda' }, ajuda) : null,
    opcoes.map((o) => h('label', { class: 'opcao' },
      h('input', { type: 'checkbox', name: nome, value: o.valor, checked: Boolean(o.marcada), on: { change: atualizar } }),
      h('span', {}, o.rotulo, o.ajuda ? h('span', { class: 'ajuda', style: 'display:block' }, o.ajuda) : null))),
    status);
  function atualizar() {
    const caixas = [...fs.querySelectorAll(`input[name="${nome}"]`)];
    const n = caixas.filter((c) => c.checked).length;
    for (const c of caixas) c.disabled = !c.checked && n >= maximo;
    status.textContent = `${n} de no máximo ${maximo} escolhida(s).`;
  }
  queueMicrotask(atualizar);
  return fs;
}

const marcados = (form, nome) => [...form.querySelectorAll(`input[name="${nome}"]:checked`)].map((i) => i.value);
const escolhido = (form, nome) => form.querySelector(`input[name="${nome}"]:checked`)?.value ?? null;

function campoNumero(rotulo, nome, { valor = 0, min = 0, max, ajuda } = {}) {
  const id = novoId(nome);
  return h('div', { class: 'campo' }, h('label', { for: id }, rotulo),
    h('input', { type: 'number', id, name: nome, value: String(valor), min: String(min), max: max !== undefined ? String(max) : null, step: '1', inputmode: 'numeric', style: 'max-width:7rem' }),
    ajuda ? h('span', { class: 'ajuda' }, ajuda) : null);
}

const lerInteiro = (form, nome) => Number.parseInt(form.querySelector(`[name="${nome}"]`)?.value ?? '0', 10);

/** Descrição de uma revelação para quem decide sobre ela. */
function descreverRevelacao(rev, visao, catalogo) {
  const alvo = rev.alvo;
  let onde = 'achado';
  if (alvo?.tipo === 'programa') onde = `programa ${nomeCarta(catalogo, visao.programas.find((p) => p.id === alvo.id)?.carta ?? alvo.id)}`;
  else if (alvo?.tipo === 'area') onde = `área de ${AREAS[alvo.area]}`;
  else if (alvo?.tipo === 'contas') onde = 'contas gerais';
  else if (rev.origem === 'crise') onde = `crise ${nomeCrise(catalogo, rev.crise)}`;
  const riscos = [...new Set((rev.riscos ?? []).map((r) => TIPOS_RISCO[r.tipo] ?? r.tipo))];
  if (rev.passivo) riscos.push(`passivo oculto de ${rev.passivo.valor}`);
  return `${ORIGENS[rev.origem] ?? rev.origem} em ${onde}${riscos.length ? `: ${riscos.join(', ')}` : ''} (gravidade ${Math.round((rev.saliencia ?? 0) * 100)}%)`;
}

const revelacoesDoMenu = (visao, menu) => visao.anoCorrente.controle.revelacoes.filter((r) => menu.revelacoes.includes(r.id));

// ---------- leituras de referência ----------

const botaoLeiturasDe = (regras, tema, catalogo) => botaoLeituras({ regras, tema }, catalogo);
const botaoDaCarta = (cat, catalogo) => botaoLeituras({ obras: cat.referencias ?? [], origem: 'esta carta', regras: regrasDaCarta(cat), tema: cat.nome }, catalogo);

const leiturasDaCrise = (catalogo, id, regras) => {
  const crise = catalogo.crises.find((c) => c.id === id);
  return { obras: crise?.referencias ?? [], origem: 'esta crise', regras, tema: `crise ${crise?.nome ?? id}` };
};

/** Leituras de cada etapa de decisão: regras do livro cujas linhas Base fundamentam a escolha. */
const LEITURAS_DAS_ETAPAS = {
  'proposta:EXE': ({ menu }) => ({ regras: ['R-3.3', 'R-6.3', 'R-9.6', 'R-2.7', ...(menu.podeCederBloco ? ['R-6.10'] : [])], tema: 'proposta de orçamento' }),
  'proposta:SOC': () => ({ regras: ['R-6.8'], obras: ['irvin-stansbury-2004'], origem: 'participação', tema: 'audiência pública' }),
  'audiencia:EXE': () => ({ regras: ['R-6.8'], obras: ['irvin-stansbury-2004'], origem: 'participação', tema: 'audiência pública' }),
  'deliberacao:LEG': () => ({ regras: ['R-6.10', 'R-9.6'], tema: 'deliberação do orçamento' }),
  'execucao:EXE': () => ({ regras: ['R-4.1', 'R-3.5', 'R-6.11'], tema: 'execução dos programas' }),
  'execucao:SOC': () => ({ regras: ['R-6.8'], tema: 'coprodução' }),
  'execucao:PAR': () => ({ regras: ['R-6.11', 'R-6.7'], tema: 'contratos com parceiros' }),
  'declaracao:EXE': () => ({ regras: ['R-6.2', 'R-3.4'], tema: 'declaração de entregas' }),
  'acoes:CTL': () => ({ regras: ['R-7.2', 'R-7.4'], tema: 'auditorias' }),
  'acoes:SOC': () => ({ regras: ['R-7.2', 'R-7.5', 'R-7.9'], tema: 'pedidos de acesso e denúncias' }),
  'resposta_pedidos:EXE': () => ({ regras: ['R-7.5'], tema: 'resposta a pedidos de acesso' }),
  'responsabilizacao:EXE': () => ({ regras: ['R-7.6', 'R-7.7'], tema: 'responsabilização' }),
  'responsabilizacao:CTL': () => ({ regras: ['R-7.6', 'R-7.8'], tema: 'sanção dos achados' }),
  'responsabilizacao:LEG': () => ({ regras: ['R-7.6'], tema: 'CPI e responsabilização' }),
  'responsabilizacao:SOC': () => ({ regras: ['R-7.7', 'R-7.8', 'R-7.9'], tema: 'mobilização diante das revelações' }),
  'sorteio:SOC': ({ menu, catalogo }) => leiturasDaCrise(catalogo, menu.crise, ['R-7.7']),
  'resposta:*': ({ menu, catalogo }) => leiturasDaCrise(catalogo, menu.crise, ['R-8.6']),
  'julgamento:LEG': () => ({ regras: ['R-7.6', 'R-9.5'], tema: 'julgamento das contas' }),
  'sorteio:ARB': ({ menu, catalogo }) => leiturasDaCrise(catalogo, menu.sorteada, ['R-8.6']),
};

/** Linha "Leituras para esta decisão" no topo do formulário, se a etapa tiver leituras. */
function leiturasDaEtapa(chave, contexto) {
  const regra = LEITURAS_DAS_ETAPAS[chave] ?? LEITURAS_DAS_ETAPAS[`${contexto.menu.etapa}:*`];
  const botao = regra ? botaoLeituras(regra(contexto), contexto.catalogo) : null;
  return botao ? h('p', { class: 'leituras-da-etapa leituras-ancora' }, botao, h('span', {}, 'Leituras de referência para esta decisão')) : null;
}

// ---------- formulários por etapa ----------

const FORMULARIOS = {
  'proposta:EXE': ({ menu, visao }) => {
    const total = menu.total;
    const atual = visao.anoCorrente.orcamento.proposta;
    const inicial = Object.fromEntries(menu.envelopes.map((e) => [e, 0]));
    if (atual) Object.assign(inicial, atual);
    else {
      // Começa com tudo repartido entre as áreas (uma proposta válida); o jogador ajusta.
      menu.areas.forEach((a, i) => { inicial[a] = Math.floor(total / menu.areas.length) + (i < total % menu.areas.length ? 1 : 0); });
    }
    const status = h('p', { 'aria-live': 'polite', class: 'ajuda' });
    const envelopes = menu.envelopes.map((e) => {
      const id = novoId(`env-${e}`);
      const campo = h('input', { type: 'number', id, name: `env-${e}`, value: String(inicial[e]), min: '0', step: '1', inputmode: 'numeric', 'aria-describedby': AJUDA_ENVELOPES[e] ? `${id}-ajuda` : null, on: { input: atualizar } });
      const passo = (d) => () => { campo.value = String(Math.max(0, (Number.parseInt(campo.value, 10) || 0) + d)); atualizar(); };
      return h('div', { class: 'envelope' },
        h('label', { for: id }, ENVELOPES[e]),
        h('button', { type: 'button', class: 'botao secundario', 'aria-label': `Diminuir ${ENVELOPES[e]}`, on: { click: passo(-1) } }, '−'),
        campo,
        h('button', { type: 'button', class: 'botao secundario', 'aria-label': `Aumentar ${ENVELOPES[e]}`, on: { click: passo(1) } }, '+'),
        AJUDA_ENVELOPES[e] ? h('span', { class: 'ajuda', id: `${id}-ajuda` }, AJUDA_ENVELOPES[e]) : null);
    });
    const idBloco = novoId('ceder');
    const cessao = menu.podeCederBloco ? h('fieldset', {}, h('legend', {}, 'Cargos para a Câmara (R-6.10)'),
      h('label', { class: 'opcao', for: idBloco },
        h('input', { type: 'checkbox', id: idBloco, name: 'ceder-bloco' }),
        h('span', {}, 'Oferecer o bloco de cargos operacionais à Câmara',
          h('span', { class: 'ajuda', style: 'display:block' }, 'Oferta sigilosa. Se a Câmara aceitar, os cargos vão para aliados dela: conta como emenda atendida para o Legislativo, você não ganha o capital político do bloco e o risco de integridade sobe.')))) : null;
    const corpo = h('div', {}, h('p', {}, `Distribua o orçamento do ano (${total}) entre os envelopes. A Câmara vai deliberar sobre a proposta.`), h('div', { class: 'envelopes' }, envelopes), status, cessao);
    function ler() { return Object.fromEntries(menu.envelopes.map((e) => [e, Number.parseInt(corpo.querySelector(`[name="env-${e}"]`).value, 10) || 0])); }
    function atualizar() {
      const p = ler();
      const prob = problemaDaProposta(p, total);
      status.textContent = `Distribuído: ${somaProposta(p)} de ${total}.${prob ? ` Atenção: ${prob}.` : ' Pronto para enviar.'}`;
    }
    queueMicrotask(atualizar);
    return { corpo, decisao: () => { const p = ler(); const prob = problemaDaProposta(p, total); if (prob) throw new Error(`Proposta inválida: ${prob}.`); return { proposta: p, ...(corpo.querySelector('[name="ceder-bloco"]')?.checked ? { cederBloco: true } : {}) }; } };
  },

  'proposta:SOC': ({ menu }) => {
    const nome = novoId('aud');
    const opcoes = [{ valor: '', rotulo: 'Não convocar audiência' },
      ...menu.areasAudiencia.map((a) => ({ valor: a, rotulo: `Convocar audiência sobre ${AREAS[a]}`, ajuda: `Custa ${menu.custoAudiencia} de mobilização.` }))];
    const corpo = h('div', {}, menu.areasAudiencia.length ? null : h('p', { class: 'ajuda' }, 'Sem mobilização ou ações suficientes para convocar audiência neste ano.'),
      grupoRadio('Audiência pública (R-5.4)', nome, opcoes, '', 'Se o Executivo remanejar orçamento para a área, o governo ganha legitimidade; se ignorar, a confiança cívica cai.'));
    return { corpo, decisao: () => { const a = escolhido(corpo, nome); return a ? { audiencia: a } : {}; } };
  },

  'audiencia:EXE': ({ menu }) => {
    const nome = novoId('rem');
    const origens = menu.origens.filter((o) => o.maximo > 0);
    const opcoes = [{ valor: '', rotulo: 'Ignorar a audiência', ajuda: 'A confiança cívica cai.' },
      ...origens.map((o) => ({ valor: o.de, rotulo: `Remanejar de ${ENVELOPES[o.de]} para ${AREAS[menu.area]}`, ajuda: `Até ${o.maximo}. O governo ganha +1 de legitimidade.` }))];
    const corpo = h('div', {}, grupoRadio(`A Sociedade Civil pede mais recursos para ${AREAS[menu.area]}`, nome, opcoes, ''),
      campoNumero('Quanto remanejar', 'quantidade', { valor: 1, min: 1 }));
    return {
      corpo,
      decisao: () => {
        const de = escolhido(corpo, nome);
        if (!de) return {};
        const q = lerInteiro(corpo, 'quantidade');
        const max = origens.find((o) => o.de === de).maximo;
        if (!(q >= 1 && q <= max)) throw new Error(`Remaneje de 1 a ${max} de ${ENVELOPES[de]}.`);
        return { remanejar: { de, quantidade: q } };
      },
    };
  },

  'deliberacao:LEG': ({ menu }) => {
    const nome = novoId('del');
    const p = menu.proposta;
    const tabela = h('table', {}, h('caption', { class: 'visualmente-oculto' }, 'Proposta do Executivo'),
      h('tbody', {}, Object.entries(p).map(([e, v]) => h('tr', {}, h('th', { scope: 'row' }, ENVELOPES[e]), h('td', { class: 'num' }, v)))));
    const cortes = h('fieldset', {}, h('legend', {}, `Emendas (até ${menu.emendasDisponiveis})`),
      h('p', { class: 'ajuda' }, 'Cada emenda tira 1 de um envelope para as bases da Câmara: vale 2 pontos para o Legislativo e custa 1 de legitimidade ao governo.'),
      h('div', { class: 'envelopes' }, ['saude', 'educacao', 'mobilidade', 'transparencia', 'medicao', 'reserva'].filter((e) => p[e] > 0)
        .map((e) => campoNumero(`Cortar de ${ENVELOPES[e]}`, `corte-${e}`, { valor: 0, max: p[e] }))));
    const opcoes = [{ valor: 'aprovar', rotulo: 'Aprovar sem alterações' },
      ...(menu.opcoes.includes('emendas') ? [{ valor: 'emendas', rotulo: 'Aprovar com emendas' }] : []),
      { valor: 'rejeitar', rotulo: 'Rejeitar', ajuda: 'O Executivo executa só 70% da proposta.' }];
    const idBloco = novoId('aceitar');
    const bloco = menu.blocoOferecido ? h('fieldset', {}, h('legend', {}, 'Oferta de cargos (R-6.10)'),
      h('p', {}, 'O Executivo ofereceu, em sigilo, o bloco de cargos operacionais para aliados da Câmara.'),
      h('label', { class: 'opcao', for: idBloco },
        h('input', { type: 'checkbox', id: idBloco, name: 'aceitar-bloco' }),
        h('span', {}, 'Aceitar o bloco de cargos operacionais',
          h('span', { class: 'ajuda', style: 'display:block' }, 'Conta como uma emenda atendida, sem gastar emenda nem tirar legitimidade. Não dá para aceitar e rejeitar o orçamento.')))) : null;
    const corpo = h('div', {}, h('h3', {}, 'Proposta do Executivo'), tabela, grupoRadio('Sua deliberação', nome, opcoes, 'aprovar'),
      menu.opcoes.includes('emendas') ? cortes : null, bloco);
    const comBloco = (d) => {
      if (!corpo.querySelector('[name="aceitar-bloco"]')?.checked) return d;
      if (d.opcao === 'rejeitar') throw new Error('Não dá para aceitar o bloco de cargos e rejeitar o orçamento.');
      return { ...d, aceitarBloco: true };
    };
    return {
      corpo,
      decisao: () => {
        const opcao = escolhido(corpo, nome);
        if (opcao !== 'emendas') return comBloco({ opcao });
        const c = {};
        for (const e of Object.keys(p)) { const v = lerInteiro(corpo, `corte-${e}`); if (v > 0) c[e] = v; }
        const n = Object.values(c).reduce((s, v) => s + v, 0);
        if (n < 1) throw new Error('Para aprovar com emendas, faça ao menos 1 emenda.');
        if (n > menu.emendasDisponiveis) throw new Error(`Você tem só ${menu.emendasDisponiveis} emenda(s).`);
        return comBloco({ opcao, cortes: c });
      },
    };
  },

  'execucao:EXE': maoDoExecutivo,

  'execucao:SOC': ({ menu, catalogo }) => {
    const corpo = h('div', {}, grupoCaixas('Adesão à coprodução (R-6.8)', 'adesao',
      menu.adesoes.map((id) => ({ valor: id, rotulo: nomeCarta(catalogo, id) })), menu.maximo,
      'Programas de coprodução só funcionam se a Sociedade Civil aderir. Cada adesão gasta 1 de mobilização, e só vale se o Executivo jogar a carta.'));
    return { corpo, decisao: () => ({ adesoes: marcados(corpo, 'adesao') }) };
  },

  'execucao:PAR': ({ menu, catalogo }) => {
    const corpo = h('div', {}, grupoCaixas('Propostas com preço baixo (R-6.9)', 'preco',
      menu.precoBaixo.map((id) => ({ valor: id, rotulo: nomeCarta(catalogo, id) })), menu.maximo,
      'Preço baixo barateia o contrato em 1 para o Executivo, mas aumenta o risco. Contrato sem sanção pontua para vocês; com preço baixo, vale 1 a mais.'));
    return { corpo, decisao: () => ({ precoBaixo: marcados(corpo, 'preco') }) };
  },

  'declaracao:EXE': ({ menu, visao, catalogo }) => {
    const corpo = h('div', {}, h('p', {}, 'Declare as entregas de cada programa. Declarar mais do que foi realizado pode render pontos e legitimidade, mas vira risco oculto se ninguém descobrir agora, e custa caro se descobrirem.'),
      menu.programas.map((p) => campoNumero(`${nomeCarta(catalogo, visao.programas.find((x) => x.id === p.id)?.carta ?? p.id)}: realizadas ${p.realizadas}`, `ent-${p.id}`, { valor: p.realizadas, min: 0 })));
    return {
      corpo,
      decisao: () => {
        const entregas = {};
        for (const p of menu.programas) {
          const v = lerInteiro(corpo, `ent-${p.id}`);
          if (!(v >= 0)) throw new Error('Declare números inteiros, zero ou mais.');
          entregas[p.id] = v;
        }
        return { entregas };
      },
    };
  },

  'acoes:CTL': ({ menu, visao, catalogo }) => {
    const rotulo = (a) => (a.tipo === 'programa' ? `Programa ${nomeCarta(catalogo, visao.programas.find((p) => p.id === a.id)?.carta ?? a.id)}` : a.tipo === 'area' ? `Área de ${AREAS[a.area]}` : a.tipo === 'nomeacoes' ? 'Nomeações do ano (pode achar patronagem)' : 'Contas gerais (pode revelar passivo oculto)');
    const corpo = h('div', {}, grupoCaixas('Auditorias (R-7.3)', 'auditoria',
      menu.alvos.map((a, i) => ({ valor: String(i), rotulo: rotulo(a) })), menu.maximo,
      `Cada auditoria gasta 1 ficha. A partir de ${menu.limiarPressao} auditorias no ano, ativa a pressão de controle: no ano seguinte, cada programa custa 1 a mais (R-7.4).`));
    return { corpo, decisao: () => ({ auditorias: marcados(corpo, 'auditoria').map((i) => menu.alvos[Number(i)]) }) };
  },

  'acoes:SOC': ({ menu, visao, catalogo }) => {
    const status = h('p', { class: 'ajuda', 'aria-live': 'polite' });
    const linhas = menu.programas.map((id) => {
      const nome = novoId('soc');
      const prog = visao.programas.find((p) => p.id === id);
      return h('fieldset', {}, h('legend', {}, nomeCarta(catalogo, prog?.carta ?? id)),
        ['nada', 'pedido', 'denuncia'].map((v) => h('label', { class: 'opcao', style: 'display:inline-flex;margin-right:1rem' },
          h('input', { type: 'radio', name: nome, value: v, checked: v === 'nada', dataset: { programa: id }, on: { change: atualizar } }),
          { nada: 'Nada', pedido: 'Pedido de acesso', denuncia: 'Denúncia' }[v])));
    });
    const corpo = h('div', {}, h('p', { class: 'ajuda' }, `Pedido de acesso: o Executivo responde ou recusa (com a lei de acesso forte, recusar custa legitimidade). Denúncia: aciona a apuração. Cada um gasta 1 de mobilização; no máximo ${menu.maximo}.`), linhas, status);
    function escolhas() { return [...corpo.querySelectorAll('input[type=radio]:checked')].map((i) => ({ programa: i.dataset.programa, acao: i.value })); }
    function atualizar() { const n = escolhas().filter((e) => e.acao !== 'nada').length; status.textContent = `${n} de no máximo ${menu.maximo} ação(ões).`; }
    queueMicrotask(atualizar);
    return {
      corpo,
      decisao: () => {
        const e = escolhas();
        const pedidos = e.filter((x) => x.acao === 'pedido').map((x) => x.programa);
        const denuncias = e.filter((x) => x.acao === 'denuncia').map((x) => x.programa);
        if (pedidos.length + denuncias.length > menu.maximo) throw new Error(`No máximo ${menu.maximo} pedido(s) e denúncia(s) somados.`);
        return { pedidos, denuncias };
      },
    };
  },

  'resposta_pedidos:EXE': ({ menu, visao, catalogo }) => {
    const nomes = {};
    const corpo = h('div', {}, menu.pedidos.map((id) => {
      nomes[id] = novoId('ped');
      return grupoRadio(`Pedido de acesso sobre ${nomeCarta(catalogo, visao.programas.find((p) => p.id === id)?.carta ?? id)}`, nomes[id],
        [{ valor: 'responder', rotulo: 'Responder', ajuda: 'A Sociedade Civil passa a ver o detalhe; responder ocupa 1 vaga de programa no próximo ano.' },
          { valor: 'recusar', rotulo: 'Recusar', ajuda: 'Com Transparência de direito alta, recusar custa 1 de legitimidade.' }], 'responder');
    }));
    return { corpo, decisao: () => ({ respostas: Object.fromEntries(menu.pedidos.map((id) => [id, escolhido(corpo, nomes[id])])) }) };
  },

  'responsabilizacao:EXE': ({ menu, visao, catalogo }) => {
    const nomes = {};
    const revs = revelacoesDoMenu(visao, menu);
    const corpo = h('div', {}, h('p', {}, `Você tem ${plural(menu.capitalPolitico, 'ponto', 'pontos')} de capital político.`),
      revs.map((r) => {
        nomes[r.id] = novoId('resp');
        return grupoRadio(descreverRevelacao(r, visao, catalogo), nomes[r.id],
          [{ valor: 'pagar_capital', rotulo: 'Gastar capital político para conter o desgaste' },
            { valor: 'perder_legitimidade', rotulo: 'Assumir o desgaste (perde legitimidade)' }],
          menu.capitalPolitico > 0 ? 'pagar_capital' : 'perder_legitimidade');
      }));
    return {
      corpo,
      decisao: () => {
        const respostas = Object.fromEntries(revs.map((r) => [r.id, escolhido(corpo, nomes[r.id])]));
        const pagas = Object.values(respostas).filter((v) => v === 'pagar_capital').length;
        if (pagas > menu.capitalPolitico) throw new Error(`Capital político insuficiente: você tem ${menu.capitalPolitico}.`);
        return { respostas };
      },
    };
  },

  'responsabilizacao:CTL': ({ menu, visao, catalogo }) => {
    const corpo = h('div', {}, grupoCaixas('Pareceres sancionadores', 'parecer',
      revelacoesDoMenu(visao, menu).map((r) => ({ valor: r.id, rotulo: descreverRevelacao(r, visao, catalogo) })), menu.maximo,
      'Cada parecer gasta 1 ficha e sanciona o achado: pontua para o Controle e devolve confiança cívica.'));
    return { corpo, decisao: () => ({ pareceres: marcados(corpo, 'parecer') }) };
  },

  'responsabilizacao:LEG': ({ menu, visao, catalogo }) => {
    const nome = novoId('cpi');
    const revs = revelacoesDoMenu(visao, menu);
    const corpo = h('div', {}, menu.cpiDisponivel ? null : h('p', { class: 'ajuda' }, 'A CPI do mandato já foi usada.'),
      grupoRadio('Comissão Parlamentar de Inquérito (1 por mandato)', nome,
        [{ valor: '', rotulo: 'Não abrir CPI' }, ...revs.map((r) => ({ valor: r.id, rotulo: `Abrir CPI: ${descreverRevelacao(r, visao, catalogo)}`, desativado: !menu.cpiDisponivel }))], '',
        'CPI com achado vale 4 pontos para o Legislativo.'));
    return { corpo, decisao: () => { const c = escolhido(corpo, nome); return c ? { cpi: c } : {}; } };
  },

  'responsabilizacao:SOC': ({ menu, visao, catalogo }) => {
    const corpo = h('div', {}, grupoCaixas('Mobilizar imprensa e redes', 'mobilizar',
      revelacoesDoMenu(visao, menu).map((r) => ({ valor: r.id, rotulo: descreverRevelacao(r, visao, catalogo) })), menu.maximo,
      'Cada mobilização gasta 1 de mobilização e amplia o alcance da revelação.'));
    return { corpo, decisao: () => ({ mobilizar: marcados(corpo, 'mobilizar') }) };
  },

  'sorteio:SOC': ({ menu, catalogo }) => {
    const id = novoId('mob');
    const corpo = h('div', {}, h('p', {}, `Crise sorteada: ${nomeCrise(catalogo, menu.crise)}.`),
      menu.podeMobilizar
        ? h('label', { class: 'opcao', for: id }, h('input', { type: 'checkbox', id, name: 'mobilizar' }), 'Mobilizar a cidade diante da crise (gasta mobilização; amplia a revelação)')
        : h('p', { class: 'ajuda' }, 'Não há o que mobilizar nesta crise, ou faltam recursos.'));
    return { corpo, decisao: () => (corpo.querySelector('[name=mobilizar]')?.checked ? { mobilizar: true } : {}) };
  },

  'resposta:*': ({ menu, catalogo }) => {
    const crise = catalogo.crises.find((c) => c.id === menu.crise);
    const nome = novoId('crise');
    const opcoes = crise.respostas.map((r) => ({
      valor: r.id, rotulo: r.texto, desativado: !menu.respostas.includes(r.id),
      ajuda: `${descreverEfeito(r.efeito)}${menu.respostas.includes(r.id) ? '' : ' (recursos insuficientes)'}${r.id === menu.respostaPadrao ? '. É a resposta padrão se você não decidir.' : ''}`,
    }));
    const corpo = h('div', {}, h('p', {}, h('strong', {}, crise.nome)), grupoRadio('Como responder à crise', nome, opcoes, menu.respostas.includes(menu.respostaPadrao) ? menu.respostaPadrao : menu.respostas[0]));
    return { corpo, decisao: () => ({ resposta: escolhido(corpo, nome) }) };
  },

  'julgamento:LEG': ({ visao }) => {
    const nome = novoId('jul');
    const revs = visao.anoCorrente.controle.revelacoes;
    const sancionadas = revs.filter((r) => r.sancionadaPor?.length).length;
    const corpo = h('div', {},
      h('p', {}, `No ano: ${plural(revs.length, 'achado', 'achados')}, ${plural(sancionadas, 'sancionado', 'sancionados')}.`),
      grupoRadio('Contas do Executivo (R-9.2)', nome,
        [{ valor: 'aprovar', rotulo: 'Aprovar as contas' }, { valor: 'rejeitar', rotulo: 'Rejeitar as contas', ajuda: 'Custa 1 de legitimidade ao governo.' }], 'aprovar',
        'O julgamento é coerente se rejeitar com achado sancionado ou aprovar sem achado: vale 3 pontos. Incoerente: perde 1.'));
    return { corpo, decisao: () => ({ contas: escolhido(corpo, nome) }) };
  },

  'sorteio:ARB': ({ menu, catalogo }) => {
    const nome = novoId('veto');
    const corpo = h('div', {}, h('p', {}, `O motor sorteou: ${nomeCrise(catalogo, menu.sorteada)}.`),
      grupoRadio('Arbitragem da crise (R-8.2)', nome,
        [{ valor: '', rotulo: `Manter "${nomeCrise(catalogo, menu.sorteada)}"` }, ...menu.substitutas.map((id) => ({ valor: id, rotulo: `Vetar e usar "${nomeCrise(catalogo, id)}"` }))], ''));
    return { corpo, decisao: () => { const s = escolhido(corpo, nome); return s ? { substituta: s } : {}; } };
  },
};

// ---------- mão de cartas do Executivo ----------

function maoDoExecutivo({ menu, visao, catalogo }) {
  const escolhas = new Map(); // id → { carta, fonte, publicacao, emergencial }
  const resumo = h('div', { class: 'resumo-mao', role: 'region', 'aria-label': 'Resumo da sua jogada', 'aria-live': 'polite' });
  const lista = h('ul', { class: 'mao', 'aria-label': 'Cartas de programa' });

  function opcoesDaCarta(c, item) {
    const caixa = h('div', { class: 'opcoes-carta' });
    const idPub = novoId('pub');
    const pub = h('select', { id: idPub, on: { change: (e) => { item.publicacao = e.target.value; atualizar(); } } },
      menu.publicacoes.map((p) => h('option', { value: p, selected: p === item.publicacao }, PUBLICACOES[p])));
    caixa.append(h('div', { class: 'campo leituras-ancora' }, h('label', { for: idPub }, 'Publicação', ' ', botaoLeiturasDe(['R-6.3'], 'publicação dos dados do programa', catalogo)), pub));
    if (!c.area) {
      const idF = novoId('fonte');
      caixa.append(h('div', { class: 'campo' }, h('label', { for: idF }, 'Pagar com o envelope de'),
        h('select', { id: idF, on: { change: (e) => { item.fonte = e.target.value; atualizar(); } } },
          c.fontes.map((f) => h('option', { value: f, selected: f === item.fonte }, AREAS[f])))));
    }
    const idEm = novoId('emerg');
    caixa.append(h('div', { class: 'com-leituras leituras-ancora' }, h('label', { class: 'opcao', for: idEm },
      h('input', { type: 'checkbox', id: idEm, checked: item.emergencial, on: { change: (e) => { item.emergencial = e.target.checked; atualizar(); } } }),
      h('span', {}, 'Contratação emergencial', h('span', { class: 'ajuda', style: 'display:block' }, 'Dobra as entregas, gasta 1 ação a mais e aumenta o risco de integridade.'))),
      botaoLeiturasDe(['R-6.6'], 'contratação emergencial', catalogo)));
    return caixa;
  }

  function cartaEl(cat) {
    const disponivel = menu.cartas.find((c) => c.id === cat.id);
    const motivo = motivoIndisponivel(cat, menu);
    const idCaixa = novoId('carta');
    const li = h('li', { class: `carta${disponivel ? '' : ' indisponivel'}`, 'data-area': cat.area ?? 'transversal', 'data-tipo': cat.tipo });
    const extras = descreverEfeito(cat.efeitos_extras);
    li.append(...[
      h('div', { class: 'carta-topo' },
        h('label', { class: 'opcao', for: idCaixa, style: 'padding:0' },
          h('input', { type: 'checkbox', id: idCaixa, name: 'carta', value: cat.id, disabled: !disponivel, 'aria-describedby': `${idCaixa}-info` }),
          h('span', { class: 'carta-nome' }, cat.nome)),
        h('span', { class: 'carta-selos' },
          h('span', { class: 'etiqueta' }, icone(iconeDaArea(cat.area)), cat.area ? AREAS[cat.area] : 'Transversal'),
          botaoDaCarta(cat, catalogo))),
      h('dl', { id: `${idCaixa}-info` },
        h('dt', {}, 'Tipo'), h('dd', {}, cat.contratado ? `${TIPOS_CARTA[cat.tipo]} com ${CONTRATADOS[cat.contratado] ?? cat.contratado}` : TIPOS_CARTA[cat.tipo]),
        cat.setor ? [h('dt', {}, 'Setor (Plano Diretor)'), h('dd', {}, SETORES[cat.setor] ?? cat.setor)] : null,
        h('dt', {}, 'Custo'), h('dd', {}, disponivel ? disponivel.custo : cat.custo_orcamento),
        h('dt', {}, 'Vagas'), h('dd', {}, cat.custo_capacidade),
        h('dt', {}, 'Entregas'), h('dd', {}, cat.entregas_base),
        h('dt', {}, 'Valor real'), h('dd', {}, `+${cat.efeito_valor} (no ano seguinte)`),
        h('dt', {}, 'Risco'), h('dd', {}, `${cat.risco} de 3`),
        extras !== 'sem efeito nas trilhas' ? [h('dt', {}, 'Efeitos'), h('dd', {}, extras)] : null,
        cat.exige_soc ? [h('dt', {}, 'Exige'), h('dd', {}, 'adesão da Sociedade Civil')] : null,
        cat.incentivo_gaming ? [h('dt', {}, 'Atenção'), h('dd', {}, 'incentivo forte: sob metas com punição ou ranking, induz gaming')] : null),
      h('p', { class: 'ajuda', 'data-motivo': '' }, motivo ? `Indisponível: ${motivo}.` : ''),
      cat.na_vida_real ? h('p', { class: 'ajuda' }, cat.na_vida_real) : null].filter(Boolean));
    const caixa = li.querySelector('input');
    caixa.addEventListener('change', () => {
      if (caixa.checked) {
        const item = { carta: cat.id, publicacao: 'basica', emergencial: false, fonte: disponivel.area ? undefined : fonteSugerida(disponivel, resumoDaMao(menu, [...escolhas.values()]).saldo) };
        escolhas.set(cat.id, item);
        li.classList.add('escolhida');
        li.append(opcoesDaCarta(disponivel, item));
      } else {
        escolhas.delete(cat.id);
        li.classList.remove('escolhida');
        li.querySelector('.opcoes-carta')?.remove();
      }
      atualizar();
    });
    return li;
  }

  for (const cat of catalogo.cartas) lista.append(cartaEl(cat));

  const metas = h('fieldset', {}, h('legend', {}, 'Regime de metas por área (R-6.4)', ' ', botaoLeiturasDe(['R-6.4', 'R-3.4'], 'regime de metas', catalogo)),
    h('p', { class: 'ajuda' }, 'Metas com punição e ranking melhoram o valor real, mas podem induzir gaming: o indicador sobe sem melhora real. Metas internas só ajudam com unidades honestas.'),
    menu.exigeRanking ? h('p', { class: 'mensagem-erro' }, 'O financiador exige ranking público em pelo menos uma área neste ano.') : null,
    h('div', { class: 'envelopes' }, Object.keys(menu.metasAtuais).map((a) => {
      const id = novoId(`meta-${a}`);
      return h('div', { class: 'campo' }, h('label', { for: id }, AREAS[a]),
        h('select', { id, name: `meta-${a}` }, menu.regimes.map((r) => h('option', { value: r, selected: r === menu.metasAtuais[a] }, REGIMES[r]))));
    })));
  if (menu.exigeRanking && !Object.values(menu.metasAtuais).includes('ranking_publico')) {
    const primeira = metas.querySelector('select');
    if (primeira) primeira.value = 'ranking_publico';
  }

  const nomeacoes = menu.cargos ? h('fieldset', {}, h('legend', {}, 'Nomeações do ano (R-6.10)', ' ', botaoLeiturasDe(['R-6.10'], 'nomeações', catalogo)),
    h('p', { class: 'ajuda' }, `Mérito não rende nada agora; dois anos seguidos com os cargos técnicos por mérito dão +1 de Capacidade estatal. Patronagem dá capital político (+${menu.ganhoPatronagem.tecnico} por cargo técnico, +${menu.ganhoPatronagem.bloco} pelo bloco), aumenta o risco de integridade e corta pela metade o valor real dos programas da área. Com transparência alta, pode virar notícia. Nomear não gasta ação.`),
    h('div', { class: 'envelopes' }, menu.cargos.map((cargo) => {
      if (cargo === 'operacional' && menu.blocoCedido) return h('p', { class: 'campo' }, `${CARGOS[cargo]}: cedido à Câmara.`);
      const id = novoId(`nom-${cargo}`);
      return h('div', { class: 'campo' }, h('label', { for: id }, CARGOS[cargo] ?? cargo),
        h('select', { id, name: `nom-${cargo}` }, menu.formasDeNomeacao.map((f) => h('option', { value: f, selected: f === 'merito' }, FORMAS_NOMEACAO[f]))));
    }))) : null;

  const fav = campoNumero('Favorecimentos a aliados em contratos e alocações', 'favorecimentos', { valor: 0, min: 0, ajuda: `Cada um dá +1 de capital político (você tem ${menu.capitalPolitico}), gasta 1 ação e aumenta o risco de integridade.` });
  fav.querySelector('input').addEventListener('input', atualizar);
  fav.classList.add('leituras-ancora');
  fav.querySelector('label').append(' ', botaoLeiturasDe(['R-6.7'], 'favorecimento a aliados', catalogo));

  /** Desativa as cartas que deixaram de caber depois das escolhas já feitas (e diz por quê). */
  function marcarCartasQueCabem(r) {
    for (const li of lista.children) {
      const caixa = li.querySelector('input[name=carta]');
      const c = menu.cartas.find((x) => x.id === caixa.value);
      if (!c || caixa.checked) continue;
      let motivo = null;
      if (c.vagas > menu.limiteVagas - r.vagas) motivo = 'não há vagas livres para ela';
      else if (r.acoes + 1 > menu.limiteAcoes) motivo = 'você já usou todas as ações desta fase';
      else if (!c.fontes.some((f) => r.saldo[f] >= c.custo)) motivo = `falta orçamento (custa ${c.custo})`;
      caixa.disabled = Boolean(motivo);
      li.classList.toggle('indisponivel', Boolean(motivo));
      li.querySelector('[data-motivo]').textContent = motivo ? `Indisponível agora: ${motivo}.` : '';
    }
  }

  function atualizar() {
    const r = resumoDaMao(menu, [...escolhas.values()], lerInteiro(fav, 'favorecimentos') || 0);
    marcarCartasQueCabem(r);
    limpar(resumo,
      h('ul', {},
        h('li', {}, `Saldo: ${['saude', 'educacao', 'mobilidade', 'transparencia'].map((e) => `${ENVELOPES[e]} ${r.saldo[e]}`).join(' · ')}`),
        h('li', {}, `Vagas: ${r.vagas} de ${menu.limiteVagas}`),
        h('li', {}, `Ações: ${r.acoes} de ${menu.limiteAcoes}`)),
      r.problemas.length ? h('p', { class: 'mensagem-erro', style: 'margin:.25rem 0 0' }, r.problemas.join('; ')) : null);
    return r;
  }
  queueMicrotask(atualizar);

  const corpo = h('div', {},
    h('p', {}, `Escolha os programas do ano. ${menu.pressaoControle ? 'Pressão de controle: cada programa custa 1 a mais. ' : ''}Cartas apagadas não cabem no saldo ou nas vagas.`),
    lista, resumo, metas, nomeacoes, fav);
  return {
    corpo,
    decisao: () => {
      const r = atualizar();
      if (r.problemas.length) throw new Error(`Ajuste a jogada: ${r.problemas.join('; ')}.`);
      const metasEscolhidas = Object.fromEntries(Object.keys(menu.metasAtuais).map((a) => [a, corpo.querySelector(`[name="meta-${a}"]`).value]));
      if (menu.exigeRanking && !Object.values(metasEscolhidas).includes('ranking_publico')) throw new Error('O financiador exige ranking público em pelo menos uma área.');
      return {
        programas: [...escolhas.values()].map(({ carta, fonte, publicacao, emergencial }) => ({ carta, publicacao, emergencial, ...(fonte ? { fonte } : {}) })),
        metas: metasEscolhidas,
        favorecimentos: lerInteiro(fav, 'favorecimentos') || 0,
        ...(menu.cargos ? { nomeacoes: Object.fromEntries([...corpo.querySelectorAll('select[name^="nom-"]')].map((s) => [s.name.slice(4), s.value])) } : {}),
      };
    },
  };
}

// ---------- montagem ----------

/**
 * Painel de decisão para o menu. `enviar(decisao)` devolve uma promessa (servidor).
 * Devolve o elemento do formulário.
 */
export function formularioDeDecisao({ menu, visao, catalogo, papel, minhaDecisao }, enviar) {
  const chave = `${menu.etapa}:${menu.papel}`;
  const fabrica = FORMULARIOS[chave] ?? FORMULARIOS[`${menu.etapa}:*`];
  if (!fabrica) return h('p', {}, `Etapa sem formulário: ${chave}.`);
  const { corpo, decisao } = fabrica({ menu, visao, catalogo, papel });
  const leituras = leiturasDaEtapa(chave, { menu, catalogo });
  const mensagem = h('div', { role: 'status', 'aria-live': 'polite' },
    minhaDecisao ? h('p', { class: 'mensagem-ok' }, 'Você já enviou uma decisão. Pode alterá-la e reenviar até todos decidirem.') : null);
  const botao = h('button', { class: 'botao', type: 'submit' }, minhaDecisao ? 'Reenviar decisão' : 'Enviar decisão');
  const form = h('form', { class: 'formulario-decisao', novalidate: true, on: {
    submit: async (e) => {
      e.preventDefault();
      botao.disabled = true;
      try {
        const d = decisao();
        await enviar(d);
        limpar(mensagem, h('p', { class: 'mensagem-ok' }, 'Decisão enviada. Aguardando os outros papéis.'));
        anunciar('Decisão enviada.');
      } catch (err) {
        limpar(mensagem, h('p', { class: 'mensagem-erro', role: 'alert' }, err.message));
      } finally {
        botao.disabled = false;
      }
    },
  } }, leituras, corpo, h('p', {}, botao), mensagem);
  return form;
}

export const etapasComFormulario = () => Object.keys(FORMULARIOS);
export { PAPEIS_CURTOS, TRILHAS };
