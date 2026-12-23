// Traduções: confere se en.ts e es.ts (src/app/shared/i18n) têm todos os textos do
// site, sem sobrar nenhum e com os mesmos {pedaços} que mudam.
//
//   npm run i18n                     confere (roda antes dos testes e do build)
//   node scripts/i18n.mjs --list     escreve todos os textos e onde aparecem
//
// Os textos saem do próprio código: i18n e i18n-atributo no HTML, "| t" nas
// expressões do HTML e t('...') no TypeScript.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseTemplate } from '@angular/compiler';
import ts from 'typescript';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = join(root, 'src/app');
const folder = 'shared/i18n';

const found = new Map(); // texto em português -> arquivos em que aparece
const problems = [];

function add(key, file) {
  if (!/\p{L}/u.test(key)) return;
  found.set(key, (found.get(key) ?? new Set()).add(file));
}

for (const entry of readdirSync(source, { recursive: true })) {
  const file = entry.replaceAll('\\', '/');
  if (file.endsWith('.spec.ts') || file.startsWith(folder)) continue;
  const text = () => readFileSync(join(source, entry), 'utf8');
  if (file.endsWith('.html')) scanTemplate(text(), file);
  else if (file.endsWith('.ts'))
    scanCode(ts.createSourceFile(file, text(), ts.ScriptTarget.Latest, true), file);
}

if (process.argv.includes('--list')) {
  for (const [key, files] of found) console.log(`${JSON.stringify(key)}  ${[...files].join(' ')}`);
} else {
  for (const name of ['en', 'es']) checkDictionary(name);
  if (problems.length) {
    console.error(problems.join('\n'));
    console.error(`\nAcerte os dicionários em src/app/${folder} (en.ts e es.ts).`);
    process.exit(1);
  }
  console.log(`Traduções completas: ${found.size} textos em inglês e espanhol.`);
}

// ---------- os textos do HTML ----------

function scanTemplate(html, file) {
  const { nodes, errors } = parseTemplate(html, file, {});
  if (errors?.length) problems.push(`${file}: ${errors[0].msg}`);

  const seen = new Set();
  (function visit(node) {
    if (!node || typeof node !== 'object' || seen.has(node)) return;
    seen.add(node);
    if (Array.isArray(node)) return node.forEach(visit);
    // a mensagem de um i18n. As de dentro dela (um @if no meio do texto) viram ICU ou
    // blocos, que o dicionário não cobre: melhor avisar do que deixar em português
    if (node.i18n?.messageString !== undefined) {
      const { messageString, meaning } = node.i18n;
      const key = messageString.replace(/\s+/g, ' ').trim();
      if (/\$(START_BLOCK|ICU)/.test(key))
        problems.push(`${file}: separe este i18n em dois: ${key}`);
      add(meaning ? `${meaning}|${key}` : key, file);
    }
    for (const child of [
      'attributes',
      'children',
      'branches',
      'cases',
      'groups',
      'empty',
      'templateAttrs',
    ]) {
      visit(node[child]);
    }
  })(nodes);

  // expressões: tudo que vem antes de "| t". O TypeScript lê "a | t: b" quase igual,
  // então basta procurar o literal (ou os dois lados do "?") à esquerda do pipe
  for (const [, text] of html.matchAll(
    /((?:'[^']*'|\([^()]*(?:\([^()]*\)[^()]*)*\)))\s*\|\s*t\b/g,
  )) {
    literalsOf(
      ts.createSourceFile('x.ts', `(${text})`, ts.ScriptTarget.Latest, true).statements[0]
        .expression,
      file,
    );
  }
  const pipes = html.match(/\|\s*t\b/g)?.length ?? 0;
  const read = [...html.matchAll(/(?:'[^']*'|\))\s*\|\s*t\b/g)].length;
  if (pipes !== read) problems.push(`${file}: "| t" só vale depois de um texto entre aspas`);
}

// ---------- os textos do TypeScript ----------

function scanCode(code, file) {
  (function visit(node) {
    if (ts.isCallExpression(node) && node.expression.getText() === 't') {
      literalsOf(node.arguments[0], file);
    }
    // o texto reserva das mensagens de erro: apiMessage(error, t('...'))
    if (
      ts.isCallExpression(node) &&
      /(api|error)Message$/i.test(node.expression.getText()) &&
      node.arguments.some(ts.isStringLiteralLike)
    ) {
      problems.push(`${file}: falta t() em ${node.getText()}`);
    }
    if (
      ts.isPropertyAssignment(node) &&
      node.name.getText() === 'template' &&
      ts.isStringLiteralLike(node.initializer)
    ) {
      scanTemplate(node.initializer.text, file);
    }
    ts.forEachChild(node, visit);
  })(code);
}

// 'texto', ('texto') ou (condição ? 'um' : 'outro')
function literalsOf(node, file) {
  if (ts.isParenthesizedExpression(node)) literalsOf(node.expression, file);
  else if (ts.isStringLiteralLike(node)) add(node.text, file);
  else if (ts.isConditionalExpression(node)) {
    literalsOf(node.whenTrue, file);
    literalsOf(node.whenFalse, file);
  } else problems.push(`${file}: texto que não dá para traduzir: ${node.getText()}`);
}

// ---------- os dicionários ----------

function checkDictionary(name) {
  const file = `${folder}/${name}.ts`;
  const code = ts.createSourceFile(
    file,
    readFileSync(join(source, file), 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  );
  const entries = new Map();
  (function visit(node) {
    if (ts.isPropertyAssignment(node)) {
      const key = node.name.text;
      if (entries.has(key)) problems.push(`${name}: repetido: ${key}`);
      entries.set(key, node.initializer.text ?? '');
    }
    ts.forEachChild(node, visit);
  })(code);

  for (const key of found.keys()) {
    if (!entries.has(key)) problems.push(`${name}: falta: ${key}`);
  }
  for (const [key, translation] of entries) {
    if (!found.has(key)) problems.push(`${name}: sobrando: ${key}`);
    else if (!translation.trim()) problems.push(`${name}: vazio: ${key}`);
    else if (placeholders(key) !== placeholders(translation))
      problems.push(`${name}: {pedaços} diferentes: ${key}`);
  }
}

function placeholders(text) {
  return [...new Set(text.match(/\{\$?\w+\}/g))].sort().join();
}
