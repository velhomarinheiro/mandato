// Leituras de referência: lógica pura (sem DOM), testável no Node.
// O catálogo público traz `referencias` = { obras, regras } e o campo `referencias` de cartas e crises.

export const TENSOES_LEITURA = [
  { id: 'medir', titulo: 'Medir sem induzir gaming' },
  { id: 'abrir', titulo: 'Abrir dados sem confundir divulgação com uso' },
  { id: 'controlar', titulo: 'Controlar sem paralisar a gestão' },
  { id: 'geral', titulo: 'Governança, valor público e desenho do jogo' },
];

/** Regras cujas leituras valem para toda carta de um tipo (R-6.11 para todas; R-6.8 para a coprodução). */
export function regrasDaCarta(carta) {
  return ['R-6.11', ...(carta?.tipo === 'coproducao' ? ['R-6.8'] : [])];
}

/** Extrai os códigos R-x.y de um texto ("R-3.3, R-3.4 e R-6.4"). */
export const codigosDeRegra = (texto) => [...new Set(String(texto ?? '').match(/R-\d+\.\d+/g) ?? [])];

/**
 * Junta as obras das regras indicadas e as obras citadas diretamente, sem repetir.
 * Devolve [{ obra, origens: ['R-3.4', 'carta'...] }] na ordem em que aparecem.
 * `origem` nomeia a fonte das obras diretas (por exemplo, 'esta carta').
 */
export function obrasDe({ regras = [], obras = [], origem = 'este tópico' } = {}, catalogo) {
  const ref = catalogo?.referencias;
  if (!ref?.obras?.length) return [];
  const porId = new Map(ref.obras.map((o) => [o.id, o]));
  const saida = new Map();
  const juntar = (id, de) => {
    const obra = porId.get(id);
    if (!obra) return;
    if (!saida.has(id)) saida.set(id, { obra, origens: [] });
    const item = saida.get(id);
    if (!item.origens.includes(de)) item.origens.push(de);
  };
  for (const id of obras) juntar(id, origem);
  for (const r of regras) for (const id of ref.regras?.[r] ?? []) juntar(id, r);
  return [...saida.values()];
}

/** Obras de uma carta: as próprias mais as das regras do seu tipo. */
export const obrasDaCarta = (carta, catalogo) =>
  obrasDe({ regras: regrasDaCarta(carta), obras: carta?.referencias ?? [], origem: 'esta carta' }, catalogo);

/** Prévia curta para o hover: "Bevan e Hood (2006); Hamblin (2008)". */
export const previaCurta = (itens) => itens.map((i) => i.obra.curta).join('; ');

/**
 * Índice invertido para a página Leituras: para cada obra, as regras, cartas e crises que a citam.
 * Devolve { [idObra]: { regras: [...], cartas: [nome...], crises: [nome...] } }.
 */
export function indiceDeLeituras(catalogo) {
  const ref = catalogo?.referencias ?? { obras: [], regras: {} };
  const indice = Object.fromEntries(ref.obras.map((o) => [o.id, { regras: [], cartas: [], crises: [] }]));
  const marcar = (id, campo, valor) => {
    if (indice[id] && !indice[id][campo].includes(valor)) indice[id][campo].push(valor);
  };
  for (const [regra, ids] of Object.entries(ref.regras ?? {})) for (const id of ids) marcar(id, 'regras', regra);
  for (const carta of catalogo?.cartas ?? []) for (const id of carta.referencias ?? []) marcar(id, 'cartas', carta.nome);
  for (const crise of catalogo?.crises ?? []) for (const id of crise.referencias ?? []) marcar(id, 'crises', crise.nome);
  const ordem = (a, b) => a.localeCompare(b, 'pt-BR', { numeric: true });
  for (const v of Object.values(indice)) v.regras.sort(ordem);
  return indice;
}

/** Obras agrupadas por tensão, em ordem alfabética do crédito curto. */
export function obrasPorTensao(catalogo) {
  const obras = catalogo?.referencias?.obras ?? [];
  return TENSOES_LEITURA.map((t) => ({
    ...t,
    obras: obras.filter((o) => o.tensao === t.id).sort((a, b) => a.curta.localeCompare(b.curta, 'pt-BR')),
  }));
}
