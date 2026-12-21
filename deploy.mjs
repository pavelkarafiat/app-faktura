// Nasazení webu na Wedos přes FTPS (explicitní TLS).
//
//   npm run deploy            – nahraje soubory na server
//   npm run deploy -- --dry   – jen vypíše, co by se nahrálo (bez připojení)
//
// Přístupové údaje se čtou ze souboru .env (viz .env.example).

import { Client } from 'basic-ftp';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// Soubory, které tvoří web. Nic jiného (README, .env, node_modules…) se nenahrává.
// index.html je poslední: odkazuje na ostatní, takže se nahraje až po nich.
const ASSETS = ['script.js', 'styles.css'];
// Záložní písmo pro PDF (Open Sans) – mění se jen výjimečně, bez verzování.
const FONTS = ['fonts/opensans-vfs.js', 'fonts/LICENSE-OpenSans.txt'];
// Ikona stránky.
const ICONS = ['favicon.svg', 'favicon-32.png', 'apple-touch-icon.png'];
const FILES = [...FONTS, ...ICONS, ...ASSETS, 'index.html'];

// Wedos posílá CSS/JS s cache na 30 dní. Aby prohlížeč po nasazení načetl nové verze,
// dostanou odkazy v index.html otisk obsahu: styles.css?v=1a2b3c4d.
function buildContents() {
  const contents = {};
  for (const f of FILES) contents[f] = readFileSync(path.join(root, f));

  let html = contents['index.html'].toString('utf8');
  for (const f of ASSETS) {
    const hash = createHash('sha256').update(contents[f]).digest('hex').slice(0, 8);
    const re = new RegExp(`((?:href|src)=")${f.replace('.', '\\.')}(?:\\?v=[^"]*)?"`, 'g');
    if (!re.test(html)) fail(`V index.html chybí odkaz na ${f}.`);
    html = html.replace(re, `$1${f}?v=${hash}"`);
  }
  contents['index.html'] = Buffer.from(html, 'utf8');
  return contents;
}

const root = path.dirname(fileURLToPath(import.meta.url));
const dryRun = process.argv.includes('--dry');

function loadConfig() {
  const envPath = path.join(root, '.env');
  if (!existsSync(envPath)) {
    fail('Chybí soubor .env – zkopírujte .env.example na .env a doplňte údaje.');
  }
  process.loadEnvFile(envPath); // vestavěné v Node.js 20.12+

  const required = ['FTP_HOST', 'FTP_USER', 'FTP_PASSWORD', 'FTP_REMOTE_DIR'];
  const missing = required.filter((k) => !process.env[k]);
  if (missing.length) fail(`V .env chybí: ${missing.join(', ')}`);

  return {
    host: process.env.FTP_HOST,
    port: Number(process.env.FTP_PORT || 21),
    user: process.env.FTP_USER,
    password: process.env.FTP_PASSWORD,
    remoteDir: process.env.FTP_REMOTE_DIR,
  };
}

function fail(msg) {
  console.error(`✖ ${msg}`);
  process.exit(1);
}

async function main() {
  const cfg = loadConfig();

  for (const f of FILES) {
    if (!existsSync(path.join(root, f))) fail(`Soubor ${f} neexistuje.`);
  }

  const contents = buildContents();
  const refs = contents['index.html'].toString('utf8').match(/(?:script\.js|styles\.css)\?v=\w+/g);
  console.log(`Cíl: ftps://${cfg.user}@${cfg.host}:${cfg.port}${cfg.remoteDir}`);
  console.log(`Odkazy v index.html: ${refs.join(', ')}`);

  if (dryRun) {
    FILES.forEach((f) => console.log(`  (dry) ${f}`));
    console.log('Dry run – nic nebylo nahráno.');
    return;
  }

  const client = new Client(30_000);
  try {
    await client.access({
      host: cfg.host,
      port: cfg.port,
      user: cfg.user,
      password: cfg.password,
      secure: true, // FTPS – explicitní TLS (AUTH TLS) na portu 21
    });
    await client.ensureDir(cfg.remoteDir); // vytvoří složku, pokud chybí, a přepne se do ní

    for (const f of FILES) {
      const dir = path.posix.dirname(f);
      if (dir === '.') await client.cd(cfg.remoteDir);
      else await client.ensureDir(`${cfg.remoteDir}/${dir}`);
      await client.uploadFrom(Readable.from(contents[f]), path.posix.basename(f));
      console.log(`  ✔ ${f}`);
    }
    console.log('Hotovo.');
  } catch (err) {
    fail(`Nasazení selhalo: ${err.message}`);
  } finally {
    client.close();
  }
}

main();
