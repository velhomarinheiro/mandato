// Criação de elementos sem innerHTML: todo texto vira nó de texto (sem risco de injeção).
export function h(tag, atributos = {}, ...filhos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(atributos ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'on') for (const [evento, fn] of Object.entries(v)) el.addEventListener(evento, fn);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  anexar(el, filhos);
  return el;
}

function anexar(el, filhos) {
  for (const f of filhos.flat(Infinity)) {
    if (f === null || f === undefined || f === false) continue;
    el.append(f instanceof Node ? f : document.createTextNode(String(f)));
  }
}

export function limpar(el, ...filhos) {
  el.replaceChildren();
  anexar(el, filhos);
  return el;
}

let contador = 0;
/** Identificador único para ligar rótulos e campos. */
export const novoId = (prefixo = 'c') => `${prefixo}-${++contador}`;

/** Anuncia uma mensagem para leitores de tela (região aria-live global). */
export function anunciar(texto, urgente = false) {
  const alvo = document.getElementById(urgente ? 'anuncio-urgente' : 'anuncio');
  if (!alvo) return;
  alvo.textContent = '';
  setTimeout(() => { alvo.textContent = texto; }, 50);
}
