/** Parser aritmético recursivo descendente. Sem eval. */
export function calculate(input: string): number | null {
  const source = input.replace(/(\d),(\d)/g, '$1.$2');
  const tokens = source.match(/\d+(?:\.\d+)?|\.\d+|[-+*/%^()]|\S/g) ?? [];
  if (!tokens.length || tokens.length > 500) return null;
  let pos = 0;
  const fail = (): never => {
    throw new Error('expressão inválida');
  };

  const expression = (): number => {
    let value = term();
    while (tokens[pos] === '+' || tokens[pos] === '-') {
      value = tokens[pos++] === '+' ? value + term() : value - term();
    }
    return value;
  };
  const term = (): number => {
    let value = unary();
    while (['*', '/', '%'].includes(tokens[pos] ?? '')) {
      const op = tokens[pos++];
      const right = unary();
      value = op === '*' ? value * right : op === '/' ? value / right : value % right;
    }
    return value;
  };
  const unary = (): number => {
    if (tokens[pos] === '-') return pos++, -unary();
    if (tokens[pos] === '+') return pos++, unary();
    return power();
  };
  const power = (): number => {
    const base = atom();
    if (tokens[pos] !== '^') return base;
    pos++;
    return base ** unary();
  };
  const atom = (): number => {
    const token = tokens[pos++];
    if (token === '(') {
      const value = expression();
      if (tokens[pos++] !== ')') fail();
      return value;
    }
    if (token === undefined || !/^(\d|\.\d)/.test(token)) fail();
    return Number(token);
  };

  try {
    const result = expression();
    return pos === tokens.length && Number.isFinite(result) ? result : null;
  } catch {
    return null;
  }
}

export const formatResult = (n: number): string => String(Number(n.toPrecision(12)));
