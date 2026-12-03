type Token =
  | { type: 'number'; value: number }
  | { type: 'op'; value: '+' | '-' | '*' | '/' }
  | { type: 'paren'; value: '(' | ')' };

const OPERATOR_CHARS = new Set(['+', '-', '*', '/']);

export function normalizeExpression(raw: string): string {
  return raw
    .replace(/[×xX]/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/,/g, '')
    .replace(/\s+/g, '');
}

export function isMathExpression(raw: string): boolean {
  const clean = normalizeExpression(raw);
  if (!clean) return false;
  // Ignore a plain positive number; check for operators or parentheses
  return /[+\-*/()]/.test(clean.slice(1)) || clean.startsWith('(');
}

export function formatExpressionDisplay(raw: string): string {
  const clean = normalizeExpression(raw);
  if (!clean) return '';
  return clean
    .replace(/\*/g, ' × ')
    .replace(/\//g, ' ÷ ')
    .replace(/\+/g, ' + ')
    .replace(/-/g, ' - ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(expr: string): Token[] | null {
  const tokens: Token[] = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];

    if (ch >= '0' && ch <= '9' || ch === '.') {
      let numStr = '';
      let dotCount = 0;
      while (i < expr.length && ((expr[i] >= '0' && expr[i] <= '9') || expr[i] === '.')) {
        if (expr[i] === '.') {
          dotCount += 1;
          if (dotCount > 1) return null;
        }
        numStr += expr[i];
        i += 1;
      }
      if (numStr === '.') return null;
      const value = Number.parseFloat(numStr);
      if (!Number.isFinite(value)) return null;
      tokens.push({ type: 'number', value });
      continue;
    }

    if (OPERATOR_CHARS.has(ch)) {
      tokens.push({ type: 'op', value: ch as '+' | '-' | '*' | '/' });
      i += 1;
      continue;
    }

    if (ch === '(' || ch === ')') {
      tokens.push({ type: 'paren', value: ch });
      i += 1;
      continue;
    }

    return null;
  }

  return tokens;
}

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function evaluateExpression(raw: string): number | null {
  const clean = normalizeExpression(raw);
  if (!clean) return null;

  const rawTokens = tokenize(clean);
  if (!rawTokens || rawTokens.length === 0) return null;
  const tokens: Token[] = rawTokens;

  let pos = 0;

  function peek(): Token | undefined {
    return tokens[pos];
  }

  function consume(): Token {
    const token = tokens[pos];
    pos += 1;
    return token;
  }

  function parseExpression(): number | null {
    let left = parseTerm();
    if (left === null) return null;

    while (true) {
      const next = peek();
      if (next?.type === 'op' && (next.value === '+' || next.value === '-')) {
        consume();
        const right = parseTerm();
        if (right === null) return null;
        left = next.value === '+' ? left + right : left - right;
      } else {
        break;
      }
    }

    return left;
  }

  function parseTerm(): number | null {
    let left = parseFactor();
    if (left === null) return null;

    while (true) {
      const next = peek();
      if (next?.type === 'op' && (next.value === '*' || next.value === '/')) {
        consume();
        const right = parseFactor();
        if (right === null) return null;
        if (next.value === '/') {
          if (right === 0) return null;
          left = left / right;
        } else {
          left = left * right;
        }
      } else {
        break;
      }
    }

    return left;
  }

  function parseFactor(): number | null {
    const next = peek();
    if (!next) return null;

    if (next.type === 'op' && (next.value === '+' || next.value === '-')) {
      consume();
      const val = parseFactor();
      if (val === null) return null;
      return next.value === '-' ? -val : val;
    }

    if (next.type === 'number') {
      consume();
      return next.value;
    }

    if (next.type === 'paren' && next.value === '(') {
      consume();
      const inner = parseExpression();
      if (inner === null) return null;
      const closing = peek();
      if (!closing || closing.type !== 'paren' || closing.value !== ')') {
        return null;
      }
      consume();
      return inner;
    }

    return null;
  }

  const result = parseExpression();
  if (result === null || pos !== tokens.length || !Number.isFinite(result)) {
    return null;
  }

  return roundCurrency(result);
}

/**
 * Evaluates a partially typed expression for live preview (e.g. "60+100+" -> 160).
 */
export function previewExpression(raw: string): number | null {
  const exact = evaluateExpression(raw);
  if (exact !== null) return exact;

  let trimmed = normalizeExpression(raw);
  while (trimmed.length > 0 && /[+\-*/.(]$/.test(trimmed)) {
    trimmed = trimmed.slice(0, -1);
  }
  if (!trimmed) return null;

  const openParens = (trimmed.match(/\(/g) || []).length;
  const closeParens = (trimmed.match(/\)/g) || []).length;
  if (openParens > closeParens) {
    trimmed += ')'.repeat(openParens - closeParens);
  }

  return evaluateExpression(trimmed);
}
