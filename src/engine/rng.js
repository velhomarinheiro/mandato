// Gerador pseudoaleatório determinístico e puro (R-2.2).
// O estado do gerador é um inteiro guardado no estado da partida.
// Cada função recebe o estado e devolve { valor, rng } com o novo estado,
// sem efeitos colaterais. Algoritmo: mulberry32.

/** Cria o estado inicial do gerador a partir de uma semente (número ou texto). */
export function criarRng(semente) {
  return { estado: hashSemente(semente) >>> 0 };
}

/** Número em [0, 1). */
export function proximo(rng) {
  let t = (rng.estado + 0x6d2b79f5) >>> 0;
  const novoEstado = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const valor = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { valor, rng: { estado: novoEstado } };
}

/** Inteiro entre min e max, inclusive. */
export function inteiro(rng, min, max) {
  if (!Number.isInteger(min) || !Number.isInteger(max) || max < min) {
    throw new RangeError(`intervalo inválido: ${min}..${max}`);
  }
  const { valor, rng: novo } = proximo(rng);
  return { valor: min + Math.floor(valor * (max - min + 1)), rng: novo };
}

/** true com a probabilidade p (entre 0 e 1). */
export function chance(rng, p) {
  const { valor, rng: novo } = proximo(rng);
  return { valor: valor < p, rng: novo };
}

/**
 * Escolhe um item conforme os pesos.
 * itens: array de { item, peso } com peso >= 0 e soma > 0.
 */
export function escolherPonderado(rng, itens) {
  const total = itens.reduce((soma, x) => soma + x.peso, 0);
  if (!(total > 0)) throw new RangeError('soma dos pesos deve ser positiva');
  const { valor, rng: novo } = proximo(rng);
  let alvo = valor * total;
  for (const x of itens) {
    if (alvo < x.peso) return { valor: x.item, rng: novo };
    alvo -= x.peso;
  }
  return { valor: itens.at(-1).item, rng: novo };
}

function hashSemente(semente) {
  const texto = String(semente);
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h;
}
