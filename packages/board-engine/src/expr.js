// Lenguaje de expresiones de las placas. Se analiza una vez y se interpreta sin eval ni new Function.
//
//   Valores: números, 'cadenas' o "cadenas", true, false y listas [a, b] (solo a la derecha de «in»).
//   Nombres: los que dé la placa (estado, variables, condiciones). Un nombre desconocido es un error.
//   Operadores, de menor a mayor prioridad: ?:  ||  &&  == !=  < <= > >= in  + -  * / %  ! - (unarios)
//   Funciones: min, max, round, floor, abs, fixed(x, decimales) y comma(texto), que cambia el punto por coma.
//
// Las plantillas son textos con expresiones entre llaves: '{round(v)} V'.

export class ExprError extends Error {
  constructor(message, source, pos) {
    super(message + (source === undefined ? '' : ` en «${source}», posición ${pos + 1}`));
    this.pos = pos;
  }
}

const FUNCTIONS = {
  min: { args: [1, Infinity], fn: (...a) => Math.min(...a.map(num)) },
  max: { args: [1, Infinity], fn: (...a) => Math.max(...a.map(num)) },
  round: { args: [1, 1], fn: x => Math.round(num(x)) },
  floor: { args: [1, 1], fn: x => Math.floor(num(x)) },
  abs: { args: [1, 1], fn: x => Math.abs(num(x)) },
  fixed: { args: [2, 2], fn: (x, n) => num(x).toFixed(Math.max(0, Math.min(6, num(n)))) },
  comma: { args: [1, 1], fn: s => String(s).replace('.', ',') },
};
export const FUNCTION_NAMES = Object.keys(FUNCTIONS);

/* Tamaño máximo de una cadena y del texto de una plantilla: sin él, s = s + s agota la memoria de la pestaña */
export const MAX_STRING = 1000;
export const MAX_TEXT = 10000;
function short(s, max) {
  if (s.length > max) throw new ExprError(`Texto demasiado largo (más de ${max} caracteres)`);
  return s;
}

function num(x) {
  if (typeof x !== 'number') throw new ExprError('Se esperaba un número y llegó ' + JSON.stringify(x));
  return x;
}

/* Fichas: { t: tipo, v: valor, p: posición } */
const PUNCT = ['&&', '||', '==', '!=', '<=', '>=', '<', '>', '+', '-', '*', '/', '%', '!', '?', ':', '(', ')', ',', '[', ']'];
function tokenize(src) {
  const out = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) { i++; continue; }
    const start = i;
    if (/[0-9.]/.test(ch)) {
      const m = /^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i.exec(src.slice(i));
      if (!m) throw new ExprError('Número mal escrito', src, i);
      out.push({ t: 'num', v: Number(m[0]), p: start });
      i += m[0].length;
    } else if (ch === "'" || ch === '"') {
      let s = '';
      i++;
      while (i < src.length && src[i] !== ch) {
        if (src[i] === '\\' && i + 1 < src.length) i++;
        s += src[i++];
      }
      if (i >= src.length) throw new ExprError('Falta cerrar la cadena', src, start);
      i++;
      out.push({ t: 'str', v: s, p: start });
    } else if (/[A-Za-z_]/.test(ch)) {
      const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i));
      out.push({ t: 'id', v: m[0], p: start });
      i += m[0].length;
    } else {
      const op = PUNCT.find(o => src.startsWith(o, i));
      if (!op) throw new ExprError(`Carácter no válido «${ch}»`, src, i);
      out.push({ t: 'op', v: op, p: start });
      i += op.length;
    }
  }
  out.push({ t: 'end', p: src.length });
  return out;
}

const BINARY = [
  ['||'], ['&&'], ['==', '!='], ['<', '<=', '>', '>=', 'in'], ['+', '-'], ['*', '/', '%'],
];

/* Analiza src y devuelve un nodo: { k: clase, ... } */
function parseAst(src) {
  const toks = tokenize(src);
  let i = 0;
  const peek = () => toks[i];
  const is = v => (peek().t === 'op' || peek().t === 'id') && peek().v === v;
  const fail = (msg, tok = peek()) => { throw new ExprError(msg, src, tok.p); };
  const expect = v => { if (!is(v)) fail(`Se esperaba «${v}»`); i++; };

  function ternary() {
    const cond = binary(0);
    if (!is('?')) return cond;
    i++;
    const a = ternary();
    expect(':');
    const b = ternary();
    return { k: '?', cond, a, b };
  }
  function binary(level) {
    if (level === BINARY.length) return unary();
    let left = binary(level + 1);
    while (BINARY[level].some(is)) {
      const op = toks[i++].v;
      const right = op === 'in' ? list() : binary(level + 1);
      left = { k: 'bin', op, left, right };
    }
    return left;
  }
  function list() {
    expect('[');
    const items = [];
    if (!is(']')) {
      do items.push(ternary()); while (is(',') && ++i);
    }
    expect(']');
    return { k: 'list', items };
  }
  function unary() {
    if (is('!') || is('-')) {
      const op = toks[i++].v;
      return { k: 'un', op, arg: unary() };
    }
    return primary();
  }
  function primary() {
    const tok = toks[i++];
    if (tok.t === 'num' || tok.t === 'str') return { k: 'lit', v: tok.v };
    if (tok.t === 'id') {
      if (tok.v === 'true' || tok.v === 'false') return { k: 'lit', v: tok.v === 'true' };
      if (tok.v === 'in') fail('«in» necesita algo a su izquierda', tok);
      if (is('(')) {
        const f = Object.hasOwn(FUNCTIONS, tok.v) ? FUNCTIONS[tok.v] : fail(`Función desconocida «${tok.v}»`, tok);
        i++;
        const args = [];
        if (!is(')')) {
          do args.push(ternary()); while (is(',') && ++i);
        }
        expect(')');
        if (args.length < f.args[0] || args.length > f.args[1]) fail(`«${tok.v}» no admite ${args.length} argumentos`, tok);
        return { k: 'call', name: tok.v, args };
      }
      return { k: 'name', name: tok.v, p: tok.p };
    }
    if (tok.t === 'op' && tok.v === '(') {
      const e = ternary();
      expect(')');
      return e;
    }
    if (tok.t === 'op' && tok.v === '[') fail('Una lista solo puede ir después de «in»', tok);
    return fail(tok.t === 'end' ? 'La expresión está incompleta' : `No se esperaba «${tok.v}»`, tok);
  }

  const ast = ternary();
  if (peek().t !== 'end') fail(`Sobra «${peek().v}»`);
  return ast;
}

/* Convierte el árbol en funciones: más rápido que recorrerlo en cada evaluación */
function compile(n, names) {
  switch (n.k) {
    case 'lit': return () => n.v;
    case 'name': names.add(n.name); return get => get(n.name);
    case 'list': { const items = n.items.map(x => compile(x, names)); return get => items.map(f => f(get)); }
    case 'call': {
      const args = n.args.map(x => compile(x, names)), fn = FUNCTIONS[n.name].fn;
      return get => fn(...args.map(f => f(get)));
    }
    case 'un': {
      const a = compile(n.arg, names);
      return n.op === '!' ? get => !a(get) : get => -num(a(get));
    }
    case '?': {
      const c = compile(n.cond, names), a = compile(n.a, names), b = compile(n.b, names);
      return get => (c(get) ? a(get) : b(get));
    }
    case 'bin': {
      const l = compile(n.left, names), r = compile(n.right, names);
      switch (n.op) {
        case '||': return get => l(get) || r(get);
        case '&&': return get => l(get) && r(get);
        case '==': return get => l(get) === r(get);
        case '!=': return get => l(get) !== r(get);
        case '<': return get => l(get) < r(get);
        case '<=': return get => l(get) <= r(get);
        case '>': return get => l(get) > r(get);
        case '>=': return get => l(get) >= r(get);
        case 'in': return get => r(get).includes(l(get));
        case '+': return get => {
          const a = l(get), b = r(get);
          return typeof a === 'string' || typeof b === 'string' ? short(String(a) + String(b), MAX_STRING) : num(a) + num(b);
        };
        case '-': return get => num(l(get)) - num(r(get));
        case '*': return get => num(l(get)) * num(r(get));
        case '/': return get => num(l(get)) / num(r(get));
        case '%': return get => num(l(get)) % num(r(get));
      }
    }
  }
  throw new Error('Nodo desconocido ' + n.k);
}

/* Expresión: { source, names, run(get) }. get(nombre) devuelve el valor de un nombre o lanza un error. */
export function parse(source) {
  if (typeof source !== 'string') throw new ExprError('La expresión debe ser un texto');
  const names = new Set();
  const run = compile(parseAst(source), names);
  return { source, names, run };
}

/* Plantilla: texto con expresiones entre llaves. Devuelve { source, names, run(get) → texto }. */
export function parseTemplate(source) {
  if (typeof source !== 'string') throw new ExprError('La plantilla debe ser un texto');
  const parts = [], names = new Set();
  let i = 0, text = '';
  while (i < source.length) {
    const ch = source[i];
    if (ch === '}') throw new ExprError('Llave «}» sin abrir', source, i);
    if (ch !== '{') { text += ch; i++; continue; }
    let j = i + 1, quote = null;
    while (j < source.length && (quote || source[j] !== '}')) {
      if (quote && source[j] === '\\') j++;
      else if (quote ? source[j] === quote : source[j] === "'" || source[j] === '"') quote = quote ? null : source[j];
      j++;
    }
    if (j >= source.length) throw new ExprError('Falta cerrar la llave', source, i);
    if (text) parts.push(text);
    text = '';
    let e;
    try {
      e = parse(source.slice(i + 1, j));
    } catch (error) {
      throw new ExprError(error.message.replace(/ en «.*$/s, '') + ' dentro de {…}', source, i + 1 + (error.pos ?? 0));
    }
    e.names.forEach(n => names.add(n));
    parts.push(e);
    i = j + 1;
  }
  if (text) parts.push(text);
  const run = get => parts.reduce((out, p) => short(out + (typeof p === 'string' ? p : String(p.run(get))), MAX_TEXT), '');
  return { source, names, run };
}

/* Espacio de nombres: valores fijos y definiciones perezosas (variables y condiciones), con detección de ciclos.
   Cada definición se calcula una sola vez mientras viva el get devuelto: hay que pedir otro cuando cambie el estado.
   defs: { nombre: expresión analizada }. base(nombre) da los valores del estado, o undefined. */
export function scope(defs, base) {
  const busy = new Set(), memo = new Map();
  return function get(name) {
    if (Object.hasOwn(defs, name)) {
      if (memo.has(name)) return memo.get(name);
      if (busy.has(name)) throw new ExprError(`«${name}» depende de sí mismo`);
      busy.add(name);
      try {
        const value = defs[name].run(get);
        memo.set(name, value);
        return value;
      } finally {
        busy.delete(name);
      }
    }
    const v = base(name);
    if (v === undefined) throw new ExprError(`Nombre desconocido «${name}»`);
    return v;
  };
}
