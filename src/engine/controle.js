// F4 Controle (R-7).
import { PARAMETROS } from './parametros.js';
import { chance } from './rng.js';
import { registrarNaCopia } from './log.js';
import { aplicarDeltaSimplesNaCopia } from './efeitos.js';
import { expectativaDeSancao, aplicarRevelacaoNaCopia } from './revelacao.js';
import {
  sortearNaCopia,
  buscarPrograma,
  programasDoAno,
  exigirLista,
  verificarLimiteDeAcoes,
  registrarAcoesNaCopia,
  gastarRecursoNaCopia,
  pontuarNaCopia,
} from './comum.js';

/** R-7.3: chance de achar, quando há algo = 50% + 5% × transp_fato, até 100%. */
export function chanceDeAchado(transpFato) {
  return Math.min(1, PARAMETROS.CHANCE_ACHADO_BASE + PARAMETROS.CHANCE_ACHADO_POR_TRANSP_FATO * transpFato);
}

/** Etapa F4/declaração: o EXE declara as entregas; a maior vira risco oculto (R-7.1). */
export function resolverDeclaracao(copia, dados, decisoes) {
  const declaradas = decisoes.EXE?.entregas ?? {};
  const doAno = programasDoAno(copia);
  for (const id of Object.keys(declaradas)) {
    if (!doAno.some((p) => p.id === id)) throw new RangeError(`programa não executado neste ano: ${id}`);
  }
  for (const p of doAno) {
    const n = declaradas[p.id] ?? p.detalhe.entregasRealizadas;
    if (!Number.isInteger(n) || n < 0) throw new RangeError(`entregas declaradas inválidas para ${p.id}`);
    p.entregasDeclaradas = n;
    if (n > p.detalhe.entregasRealizadas) {
      copia.oculto.riscos.push({
        id: `decl-${p.id}`, tipo: 'declaracao_a_maior', programa: p.id, area: p.area,
        ano: copia.ano, diferenca: n - p.detalhe.entregasRealizadas, detectado: false,
      });
    }
  }
  registrarNaCopia(copia, 'entregas_declaradas', { entregas: Object.fromEntries(doAno.map((p) => [p.id, p.entregasDeclaradas])) });
}

function validarAlvoDeAuditoria(copia, dados, alvo) {
  if (alvo?.tipo === 'programa') {
    const p = buscarPrograma(copia, alvo.id);
    if (p.ano !== copia.ano) throw new RangeError(`só se auditam programas do ano: ${alvo.id}`);
  } else if (alvo?.tipo === 'area') {
    if (!dados.cenario.areas.includes(alvo.area)) throw new RangeError(`área inválida: ${alvo.area}`);
  } else if (alvo?.tipo !== 'contas' && alvo?.tipo !== 'nomeacoes') { // R-6.10: alvo "nomeações"
    throw new RangeError(`alvo de auditoria inválido: ${JSON.stringify(alvo)}`);
  }
}

function validarProgramaDoAno(copia, id, o) {
  const p = buscarPrograma(copia, id);
  if (p.ano !== copia.ano) throw new RangeError(`${o} só vale para programas do ano: ${id}`);
  return p;
}

/**
 * Etapa F4/ações seladas (R-7.2): CTL { auditorias: [alvo] }; SOC { pedidos: [id], denuncias: [id] }.
 * Tudo é revelado junto. Se houver pedidos de acesso, o EXE responde antes de auditorias e denúncias.
 */
export function resolverAcoesSeladas(copia, dados, decisoes) {
  const ctl = copia.anoCorrente.controle;
  const auditorias = exigirLista(decisoes.CTL?.auditorias, 'auditorias');
  auditorias.forEach((a) => validarAlvoDeAuditoria(copia, dados, a));
  verificarLimiteDeAcoes(copia, 'CTL', auditorias.length);
  gastarRecursoNaCopia(copia, 'CTL', 'fichas_auditoria', auditorias.length);
  registrarAcoesNaCopia(copia, 'CTL', auditorias.length);

  const pedidos = exigirLista(decisoes.SOC?.pedidos, 'pedidos');
  const denuncias = exigirLista(decisoes.SOC?.denuncias, 'denúncias');
  pedidos.forEach((id) => validarProgramaDoAno(copia, id, 'pedido de acesso'));
  denuncias.forEach((id) => validarProgramaDoAno(copia, id, 'denúncia'));
  verificarLimiteDeAcoes(copia, 'SOC', pedidos.length + denuncias.length);
  gastarRecursoNaCopia(copia, 'SOC', 'mobilizacao',
    pedidos.length * PARAMETROS.CUSTO_PEDIDO_ACESSO + denuncias.length * PARAMETROS.CUSTO_DENUNCIA);
  registrarAcoesNaCopia(copia, 'SOC', pedidos.length + denuncias.length);

  ctl.auditorias = auditorias.map((alvo) => ({ alvo, achado: null }));
  ctl.pedidos = pedidos.map((programa) => ({ programa, resposta: null }));
  ctl.denuncias = denuncias.map((programa) => ({ programa, comprovada: null }));

  // R-7.4: 3 ou mais auditorias no ano ativam a pressão de controle no ano seguinte
  if (auditorias.length >= PARAMETROS.LIMIAR_PRESSAO_CONTROLE) copia.pendentes.pressaoControle = true;

  registrarNaCopia(copia, 'acoes_de_controle', { auditorias, pedidos, denuncias });
  if (pedidos.length === 0) resolverAuditoriasEDenunciasNaCopia(copia);
}

/** Etapa F4/resposta aos pedidos: o EXE responde ou recusa cada pedido (R-7.5). */
export function resolverRespostaPedidos(copia, dados, decisoes) {
  const respostas = decisoes.EXE?.respostas ?? {};
  for (const pedido of copia.anoCorrente.controle.pedidos) {
    const r = respostas[pedido.programa] ?? 'recusar';
    if (r === 'responder') {
      const p = buscarPrograma(copia, pedido.programa);
      if (!p.detalheVisivel.includes('SOC')) p.detalheVisivel.push('SOC');
      p.detalheObtidoPorPedido = true;
      copia.pendentes.vagasPerdidas += 1;
    } else if (r === 'recusar') {
      if (copia.trilhas.transp_direito >= PARAMETROS.LIMIAR_LEI_DE_ACESSO) aplicarDeltaSimplesNaCopia(copia, 'legitimidade', -1);
    } else {
      throw new RangeError(`resposta inválida a pedido de acesso: ${r}`);
    }
    pedido.resposta = r;
  }
  registrarNaCopia(copia, 'pedidos_respondidos', { pedidos: copia.anoCorrente.controle.pedidos });
  resolverAuditoriasEDenunciasNaCopia(copia);
}

/** Riscos ocultos não detectados que uma auditoria do alvo encontraria (R-7.3). */
function riscosDoAlvo(copia, alvo) {
  const pendentes = copia.oculto.riscos.filter((r) => !r.detectado && r.ano === copia.ano);
  if (alvo.tipo === 'programa') return pendentes.filter((r) => r.programa === alvo.id);
  if (alvo.tipo === 'area') return pendentes.filter((r) => r.area === alvo.area);
  if (alvo.tipo === 'nomeacoes') return pendentes.filter((r) => r.tipo === 'patronagem'); // R-6.10
  return [];
}

function salienciaDosRiscos(riscos) {
  return Math.max(...riscos.map((r) => PARAMETROS.SALIENCIA_ACHADO[r.tipo]));
}

function novaRevelacao(copia, dadosRevelacao) {
  const ctl = copia.anoCorrente.controle;
  const rev = {
    id: `rev-a${copia.ano}-${ctl.revelacoes.length + 1}`,
    respostaExe: null,
    sancionadaPor: [],
    impacto: null,
    mobilizada: false,
    ...dadosRevelacao,
  };
  ctl.revelacoes.push(rev);
  return rev;
}

function detectarNaCopia(copia, riscos) {
  for (const r of riscos) r.detectado = true;
}

/** R-7.2: resolve auditorias e depois denúncias. */
function resolverAuditoriasEDenunciasNaCopia(copia) {
  const ctl = copia.anoCorrente.controle;
  const p = chanceDeAchado(copia.trilhas.transp_fato);

  // R-7.3 Auditorias
  for (const aud of ctl.auditorias) {
    const { alvo } = aud;
    if (alvo.tipo === 'programa') {
      const prog = buscarPrograma(copia, alvo.id);
      prog.auditado = true;
      for (const papel of ['CTL', 'SOC']) if (!prog.detalheVisivel.includes(papel)) prog.detalheVisivel.push(papel);
    }
    if (alvo.tipo === 'contas') {
      const passivo = copia.oculto.passivos.find((x) => !x.revelado);
      aud.achado = Boolean(passivo) && sortearNaCopia(copia, chance, p);
      if (aud.achado) {
        passivo.revelado = true;
        aplicarDeltaSimplesNaCopia(copia, 'fiscal', -passivo.valor);
        novaRevelacao(copia, { origem: 'auditoria', alvo, riscos: [], passivo: { id: passivo.id, valor: passivo.valor }, programas: [], saliencia: PARAMETROS.SALIENCIA_ACHADO.passivo });
      }
    } else {
      const riscos = riscosDoAlvo(copia, alvo);
      aud.achado = riscos.length > 0 && sortearNaCopia(copia, chance, p);
      if (aud.achado) {
        detectarNaCopia(copia, riscos);
        novaRevelacao(copia, {
          origem: 'auditoria', alvo, riscos: riscos.map((r) => ({ id: r.id, tipo: r.tipo, programa: r.programa ?? null, area: r.area })),
          programas: [...new Set(riscos.map((r) => r.programa).filter(Boolean))], saliencia: salienciaDosRiscos(riscos),
        });
      }
    }
    if (aud.achado) pontuarNaCopia(copia, 'CTL', 'achados');
    else pontuarNaCopia(copia, 'CTL', 'auditorias_sem_achado');                  // R-7.4
  }

  // Denúncias (R-7.6, R-7.9)
  for (const den of ctl.denuncias) {
    const prog = buscarPrograma(copia, den.programa);
    const riscos = riscosDoAlvo(copia, { tipo: 'programa', id: den.programa });
    den.comprovada = riscos.length > 0 && sortearNaCopia(copia, chance, p);
    if (den.comprovada) {
      detectarNaCopia(copia, riscos);
      const intermediada = prog.publicacao === 'acessivel' || Boolean(prog.detalheObtidoPorPedido);
      novaRevelacao(copia, {
        origem: 'denuncia', alvo: { tipo: 'programa', id: den.programa },
        riscos: riscos.map((r) => ({ id: r.id, tipo: r.tipo, programa: r.programa, area: r.area })),
        programas: [den.programa], intermediada,
        saliencia: Math.min(1, salienciaDosRiscos(riscos) + (intermediada ? PARAMETROS.BONUS_INTERMEDIACAO : 0)),
      });
      pontuarNaCopia(copia, 'SOC', 'denuncias_comprovadas');
    }
  }
  registrarNaCopia(copia, 'resultado_do_controle', {
    auditorias: ctl.auditorias,
    denuncias: ctl.denuncias,
    revelacoes: ctl.revelacoes.map(({ id, origem, alvo, riscos, passivo, programas }) => ({ id, origem, alvo, riscos, passivo: passivo ?? null, programas })),
  });
}

/**
 * Etapa F4/responsabilização (R-7.6 a R-7.8). Para cada informação clara do ano:
 * - EXE { respostas: { idRevelacao: 'pagar_capital' | 'perder_legitimidade' } } (sem resposta: perde legitimidade)
 * - CTL { pareceres: [idRevelacao] } (1 ficha cada)
 * - LEG { cpi: idRevelacao } (1 por mandato)
 * - SOC { mobilizar: [idRevelacao] } (1 de mobilização cada, amplia o alcance)
 */
export function resolverResponsabilizacao(copia, dados, decisoes) {
  const ctl = copia.anoCorrente.controle;
  const ids = ctl.revelacoes.map((r) => r.id);
  const exigirRevelacao = (id) => { if (!ids.includes(id)) throw new RangeError(`revelação desconhecida: ${id}`); };

  const respostas = decisoes.EXE?.respostas ?? {};
  Object.keys(respostas).forEach(exigirRevelacao);
  const pareceres = exigirLista(decisoes.CTL?.pareceres, 'pareceres');
  pareceres.forEach(exigirRevelacao);
  const cpi = decisoes.LEG?.cpi ?? null;
  if (cpi !== null) exigirRevelacao(cpi);
  const mobilizar = exigirLista(decisoes.SOC?.mobilizar, 'mobilizar');
  mobilizar.forEach(exigirRevelacao);

  verificarLimiteDeAcoes(copia, 'CTL', pareceres.length);
  gastarRecursoNaCopia(copia, 'CTL', 'fichas_auditoria', pareceres.length);
  registrarAcoesNaCopia(copia, 'CTL', pareceres.length);
  if (cpi !== null) {
    gastarRecursoNaCopia(copia, 'LEG', 'cpi', 1);
    registrarAcoesNaCopia(copia, 'LEG', 1);
  }
  verificarLimiteDeAcoes(copia, 'SOC', mobilizar.length);
  gastarRecursoNaCopia(copia, 'SOC', 'mobilizacao', mobilizar.length * PARAMETROS.CUSTO_MOBILIZAR_REVELACAO);
  registrarAcoesNaCopia(copia, 'SOC', mobilizar.length);

  const pagas = Object.values(respostas).filter((r) => r === 'pagar_capital').length;
  if (pagas > copia.recursos.EXE.capital_politico) throw new RangeError('capital político insuficiente para as respostas');

  // R-7.7: a expectativa de sanção é a do mandato antes destas revelações
  const expectativa = expectativaDeSancao(copia.mandato);
  let houveSancao = false;
  for (const rev of ctl.revelacoes) {
    rev.mobilizada = mobilizar.includes(rev.id);
    rev.impacto = aplicarRevelacaoNaCopia(copia, { saliencia: rev.saliencia, mobilizada: rev.mobilizada, expectativa });

    // R-7.6 accountability branda: o EXE responde
    const r = respostas[rev.id] ?? 'perder_legitimidade';
    if (r === 'pagar_capital') copia.recursos.EXE.capital_politico -= 1;
    else if (r === 'perder_legitimidade') aplicarDeltaSimplesNaCopia(copia, 'legitimidade', -1);
    else throw new RangeError(`resposta inválida a informação clara: ${r}`);
    rev.respostaExe = r;

    // R-7.6 accountability dura: sanção por parecer do CTL ou CPI do LEG
    if (pareceres.includes(rev.id)) rev.sancionadaPor.push('CTL');
    if (cpi === rev.id) rev.sancionadaPor.push('LEG');
    if (rev.sancionadaPor.length) {
      houveSancao = true;
      aplicarDeltaSimplesNaCopia(copia, 'legitimidade', -1);
      aplicarDeltaSimplesNaCopia(copia, 'confianca_civica', 1);                  // R-7.8
      for (const id of rev.programas) buscarPrograma(copia, id).sancionado = true;
      if (rev.sancionadaPor.includes('CTL')) pontuarNaCopia(copia, 'CTL', 'sancoes');
      if (rev.sancionadaPor.includes('LEG')) pontuarNaCopia(copia, 'LEG', 'cpi_com_achado');
    }
  }
  copia.mandato.houveRespostaBranda = true;
  if (houveSancao) copia.mandato.houveSancao = true;
  ctl.responsabilizacaoFeita = true;
  registrarNaCopia(copia, 'responsabilizacao', {
    revelacoes: ctl.revelacoes.map(({ id, impacto, respostaExe, sancionadaPor, mobilizada }) => ({ id, impacto, respostaExe, sancionadaPor, mobilizada })),
  });
}
