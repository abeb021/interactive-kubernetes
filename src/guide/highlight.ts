export type TokenType =
  | 'plain'
  | 'comment'
  | 'key'
  | 'string'
  | 'number'
  | 'keyword'
  | 'flag'
  | 'command'
  | 'punctuation'
  | 'variable'
  | 'type';

export interface Token {
  type: TokenType;
  text: string;
}

const GO_KEYWORDS = new Set(
  'break default func interface select case defer go map struct chan else goto package switch const fallthrough if range type continue for import return var nil true false nil'.split(
    ' ',
  ),
);

const BASH_COMMANDS = new Set(
  'kubectl kubeadm kubelet etcdctl crictl ctr curl wget echo cat grep helm kustomize argocd flux jq watch openssl systemctl journalctl ip ss'.split(
    ' ',
  ),
);

const KUBECTL_VERBS = new Set(
  'get apply describe logs exec delete create rollout diff top cordon drain uncordon auth config explain api-resources cluster-info port-forward run wait scale patch edit expose label annotate events version set replace'.split(
    ' ',
  ),
);

function splitComment(line: string, marker: string): [string, string] | null {
  let quote: string | null = null;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (quote) {
      if (ch === '\\' && quote === '"') {
        i += 1;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch;
      continue;
    }
    if (line.startsWith(marker, i)) {
      if (marker === '#' && i > 0 && !/\s/.test(line[i - 1])) continue;
      return [line.slice(0, i), line.slice(i)];
    }
  }
  return null;
}

function tokenizeYamlValue(value: string): Token[] {
  const tokens: Token[] = [];
  let rest = value;
  while (rest.length) {
    let m: RegExpMatchArray | null;
    if ((m = rest.match(/^(\s+)/))) {
      tokens.push({ type: 'plain', text: m[1] });
    } else if ((m = rest.match(/^("[^"]*"|'[^']*')/))) {
      tokens.push({ type: 'string', text: m[1] });
    } else if ((m = rest.match(/^(\{\{.*?\}\})/))) {
      tokens.push({ type: 'variable', text: m[1] });
    } else if ((m = rest.match(/^(&|\*)[\w-]+/))) {
      tokens.push({ type: 'variable', text: m[0] });
    } else if ((m = rest.match(/^([|>][-+]?\d*)/))) {
      tokens.push({ type: 'punctuation', text: m[1] });
    } else if ((m = rest.match(/^(true|false|null|yes|no|on|off)(?=\s|$|,|\])/i))) {
      tokens.push({ type: 'keyword', text: m[1] });
    } else if ((m = rest.match(/^-?\d+(\.\d+)?(m|Mi|Gi|Ki|Ti|s|ms|%)?(?=\s|$|,|\])/))) {
      tokens.push({ type: 'number', text: m[0] });
    } else if ((m = rest.match(/^[{}[\],:]/))) {
      tokens.push({ type: 'punctuation', text: m[0] });
    } else if ((m = rest.match(/^[^\s{}[\],:'"]+/))) {
      tokens.push({ type: 'plain', text: m[0] });
    } else {
      tokens.push({ type: 'plain', text: rest[0] });
      rest = rest.slice(1);
      continue;
    }
    rest = rest.slice(m[0].length);
  }
  return tokens;
}

function tokenizeYamlLine(line: string): Token[] {
  const commentSplit = splitComment(line, '#');
  const code = commentSplit ? commentSplit[0] : line;
  const comment = commentSplit ? commentSplit[1] : '';
  const tokens: Token[] = [];
  const keyMatch = code.match(/^(\s*(?:-\s+)?)((?:[A-Za-z0-9_.-]|\/)+)(:)(?=\s|$)/);
  if (keyMatch) {
    const leading = keyMatch[1];
    const dashMatch = leading.match(/^(\s*)(-\s+)?$/);
    if (dashMatch) {
      if (dashMatch[1]) tokens.push({ type: 'plain', text: dashMatch[1] });
      if (dashMatch[2]) tokens.push({ type: 'punctuation', text: dashMatch[2] });
    } else {
      tokens.push({ type: 'plain', text: leading });
    }
    tokens.push({ type: 'key', text: keyMatch[2] });
    tokens.push({ type: 'punctuation', text: keyMatch[3] });
    tokens.push(...tokenizeYamlValue(code.slice(keyMatch[0].length)));
  } else {
    tokens.push(...tokenizeYamlValue(code));
  }
  if (comment) tokens.push({ type: 'comment', text: comment });
  return tokens;
}

function tokenizeBashLine(line: string): Token[] {
  const commentSplit = splitComment(line, '#');
  const code = commentSplit ? commentSplit[0] : line;
  const comment = commentSplit ? commentSplit[1] : '';
  const tokens: Token[] = [];
  let rest = code;
  let commandExpected = true;
  let lastCommand = '';
  while (rest.length) {
    let m: RegExpMatchArray | null;
    if ((m = rest.match(/^(\s+)/))) {
      tokens.push({ type: 'plain', text: m[1] });
    } else if ((m = rest.match(/^("(?:\\.|[^"\\])*"|'[^']*')/))) {
      tokens.push({ type: 'string', text: m[1] });
      commandExpected = false;
    } else if ((m = rest.match(/^(\$\{[^}]+\}|\$[A-Za-z_][A-Za-z0-9_]*)/))) {
      tokens.push({ type: 'variable', text: m[1] });
      commandExpected = false;
    } else if ((m = rest.match(/^(?:\||&&|;|>|<)\s*/))) {
      tokens.push({ type: 'punctuation', text: m[1].trimEnd() });
      if (m[1].trimEnd() !== '>') commandExpected = true;
      if (m[1].length > m[1].trimEnd().length) tokens.push({ type: 'plain', text: m[1].slice(m[1].trimEnd().length) });
    } else if ((m = rest.match(/^(--?[A-Za-z0-9][\w-]*(?:=("[^"]*"|'[^']*'|[^\s]+))?)/))) {
      tokens.push({ type: 'flag', text: m[1] });
      commandExpected = false;
    } else if ((m = rest.match(/^([A-Za-z_][\w.-]*)/))) {
      const word = m[1];
      if (commandExpected && BASH_COMMANDS.has(word)) {
        tokens.push({ type: 'command', text: word });
        lastCommand = word;
        commandExpected = false;
      } else if (lastCommand === 'kubectl' && KUBECTL_VERBS.has(word)) {
        tokens.push({ type: 'keyword', text: word });
      } else {
        tokens.push({ type: 'plain', text: word });
      }
    } else if ((m = rest.match(/^(\d+(\.\d+)?)/))) {
      tokens.push({ type: 'number', text: m[1] });
      commandExpected = false;
    } else {
      tokens.push({ type: 'plain', text: rest[0] });
      rest = rest.slice(1);
      continue;
    }
    rest = rest.slice(m[0].length);
  }
  if (comment) tokens.push({ type: 'comment', text: comment });
  return tokens;
}

function tokenizeCodeLine(line: string, lang: string): Token[] {
  const cStyle = lang === 'go' || lang === 'ts' || lang === 'js' || lang === 'json';
  const commentSplit = cStyle ? splitComment(line, '//') : null;
  const code = commentSplit ? commentSplit[0] : line;
  const comment = commentSplit ? commentSplit[1] : '';
  const tokens: Token[] = [];
  let rest = code;
  while (rest.length) {
    let m: RegExpMatchArray | null;
    if ((m = rest.match(/^(\s+)/))) {
      tokens.push({ type: 'plain', text: m[1] });
    } else if ((m = rest.match(/^("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`[^`]*`)/))) {
      tokens.push({ type: 'string', text: m[1] });
    } else if ((m = rest.match(/^([A-Za-z_$][\w$]*)(?=\s*:)/)) && lang === 'json') {
      tokens.push({ type: 'key', text: m[1] });
    } else if ((m = rest.match(/^([A-Za-z_$][\w$]*)/))) {
      tokens.push({ type: GO_KEYWORDS.has(m[1]) ? 'keyword' : 'plain', text: m[1] });
    } else if ((m = rest.match(/^(\d+(\.\d+)?)/))) {
      tokens.push({ type: 'number', text: m[1] });
    } else if ((m = rest.match(/^([{}()[\],.;:])/))) {
      tokens.push({ type: 'punctuation', text: m[1] });
    } else {
      tokens.push({ type: 'plain', text: rest[0] });
      rest = rest.slice(1);
      continue;
    }
    rest = rest.slice(m[0].length);
  }
  if (comment) tokens.push({ type: 'comment', text: comment });
  return tokens;
}

export function tokenizeLine(line: string, lang: string): Token[] {
  const l = lang.toLowerCase();
  if (!line) return [{ type: 'plain', text: '' }];
  if (l === 'yaml' || l === 'yml') return tokenizeYamlLine(line);
  if (l === 'bash' || l === 'sh' || l === 'shell') return tokenizeBashLine(line);
  if (l === 'go' || l === 'json' || l === 'ts' || l === 'js') return tokenizeCodeLine(line, l);
  return [{ type: 'plain', text: line }];
}
