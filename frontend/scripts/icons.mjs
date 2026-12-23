// Fontes do site, guardadas em src/fonts: a página não depende do Google nem
// conta pra ele quem a visita.
//
//   npm run icons            baixa de novo (rode ao usar um ícone que ainda não existia)
//   node scripts/icons.mjs --check   só confere (roda antes dos testes e do build)
//
// A fonte completa dos ícones tem 4 MB. Aqui vão só os que o código usa: todo
// texto entre aspas ou entre tags que é o nome de um ícone. Pode sobrar algum
// que não é ícone ("search" também é o nome de um campo), mas nunca faltar.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = join(root, 'src');
const fonts = join(source, 'fonts');
const listFile = join(fonts, 'icons.txt'); // os que estão na fonte
const namesFile = join(root, 'scripts/icon-names.txt'); // todos os que existem
const checking = process.argv.includes('--check');

// com o nome de um navegador atual, o Google responde com fontes variáveis em woff2
const headers = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
};

// a lista oficial, com os apelidos ("expand_more" é outro nome de "keyboard_arrow_down")
if (!checking) {
  const codepoints = await download(
    'https://raw.githubusercontent.com/google/material-design-icons/master/variablefont/MaterialSymbolsOutlined%5BFILL%2CGRAD%2Copsz%2Cwght%5D.codepoints',
  );
  const names = (await codepoints.text())
    .trim()
    .split('\n')
    .map((line) => line.split(' ')[0]);
  writeFileSync(namesFile, names.join('\n') + '\n');
}
const known = new Set(lines(namesFile));

const used = new Set();
for (const entry of readdirSync(source, { recursive: true })) {
  if (!/\.(ts|html)$/.test(entry) || entry.endsWith('.spec.ts')) continue;
  const text = readFileSync(join(source, entry), 'utf8');
  for (const [, , quoted, content] of text.matchAll(
    /(['"`])([a-z0-9_]+)(?=\1)|>\s*([a-z0-9_]+)\s*(?=<)/g,
  )) {
    const name = quoted ?? content;
    if (known.has(name)) used.add(name);
  }
}

const icons = [...used].sort();

if (checking) {
  const saved = new Set(lines(listFile));
  const missing = icons.filter((icon) => !saved.has(icon));
  if (missing.length) {
    console.error(
      `Ícones que ainda não estão na fonte: ${missing.join(', ')}\nRode: npm run icons`,
    );
    process.exit(1);
  }
  process.exit(0);
}

async function download(url) {
  const response = await fetch(url, { headers });
  if (!response.ok) throw new Error(`${response.status} em ${url}`);
  return response;
}

// só as variações que o CSS usa: traço de 300 a 400 e ícone cheio ou vazado
const iconsCss = await (
  await download(
    'https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,300..400,0..1,0' +
      `&icon_names=${icons.join(',')}`,
  )
).text();
await save('icons.woff2', iconsCss.match(/url\((https:[^)]+)\)/)[1]);

// Inter: um arquivo por alfabeto. Português cabe no "latin"; o "latin-ext" só é
// baixado se aparecer uma letra dele (ver unicode-range em styles/_fonts.scss)
const interCss = await (
  await download('https://fonts.googleapis.com/css2?family=Inter:wght@400..700&display=swap')
).text();
for (const subset of ['latin', 'latin-ext']) {
  const block = interCss.split('/* ').find((part) => part.startsWith(`${subset} */`));
  await save(`inter-${subset}.woff2`, block.match(/url\((https:[^)]+)\)/)[1]);
  console.log(`${subset}: ${block.match(/unicode-range: ([^;]+)/)[1]}`);
}

// \r: no Windows o git pode trocar o fim de linha
function lines(file) {
  return readFileSync(file, 'utf8').trim().split(/\r?\n/);
}

writeFileSync(listFile, icons.join('\n') + '\n');

async function save(name, url) {
  const data = Buffer.from(await (await download(url)).arrayBuffer());
  writeFileSync(join(fonts, name), data);
  console.log(`${name}: ${Math.round(data.length / 1024)} KB`);
}
console.log(`${icons.length} ícones`);
