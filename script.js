const poradi = document.querySelector('#poradi');
const polozka = document.querySelector('#polozka');
const castka = document.querySelector('#castka');
const odberatel = document.querySelector('#odberatel');
const nazev = document.querySelector('#nazev');
const page = document.querySelector('page');
const form = document.querySelector('.form-pane');
const button = document.querySelector('#savePdf');
const previewPane = document.querySelector('.preview-pane');
const previewScaler = document.querySelector('.preview-scaler');
const date = document.querySelector('input[type="date"]');
const accountID = '670100-2201688103/6210';
const accountPrefix = '670100';
const accountNumber = '2201688103';
const bankCode = '6210';

if (!date.value) {
  date.value = new Date().toISOString().split('T')[0];
}

const dodavatel = `Ing. Pavel Karafiát
Krynická 493/5
181 00, Praha 8
neplátce DPH
IČ: 02181762
DIČ: CZ8205060952`;

// Živý náhled: překreslení při každé změně (s krátkým zpožděním, ať QR kód neproblikává).
let renderTimer;
function scheduleRender() {
  clearTimeout(renderTimer);
  renderTimer = setTimeout(renderPage, 150);
}
form.addEventListener('input', scheduleRender);
form.addEventListener('change', renderPage);
button.addEventListener('click', savePdf);


function qrUrl() {
  const params = new URLSearchParams({
    accountPrefix,
    accountNumber,
    bankCode,
    amount: castka.value,
    currency: 'CZK',
    message: nazev.value,
  });
  return `https://api.paylibo.com/paylibo/generator/czech/image?${params}`;
}

function renderPage() {
  const d = parseDate(date);

  let templatePlatbaCredentialsLeft = `Datum vystavení:<br>
<b>Datum splatnosti:</b><br>
Bankovní účet:<br>`;

  let templatePlatbaCredentialsRight = `${d.czShort}<br>
<b>${d.czShortPlus14}</b><br>
${accountID}`;

  let templateFooter = `Vystavil Pavel Karafiát | +420 604 651788 | pk@pavelkarafiat.cz | ${d.czLong}`;

  let template = `<h1>Faktura ${d.code}</h1>

<div class="polozka">
${polozka.value}
</div>

<div class="castka">
<b>Celkem k úhradě: ${castka.value} Kč.</b>
</div>

<img src="${qrUrl()}" crossorigin="anonymous" class="qrcode" alt="QR platba">

<div class="flexwrapp">
<div>${templatePlatbaCredentialsLeft}</div>
<div>${templatePlatbaCredentialsRight}</div>
</div>

<div class="flexwrapp textwrap">
<p>ODBĚRATEL:<br>${odberatel.value}</p>
<p>DODAVATEL:<br>${dodavatel}</p>
</div>

<div class="footer">
${templateFooter}
</div>`;

  // QR obrázek nenačítat znovu, pokud se jeho adresa nezměnila.
  const oldImg = page.querySelector('img.qrcode');
  page.innerHTML = template;
  if (oldImg && oldImg.src === page.querySelector('img.qrcode').src) {
    page.querySelector('img.qrcode').replaceWith(oldImg);
  }
}

function parseDate(str) {
  let date = new Date(str.value);
  let code = str.value.replace(/-/g, '') + poradi.value;

  moment.locale('cs');
  let czLong = moment(date).format('LL');
  let czShort = moment(date).format('l');
  let czShortPlus14 = moment(date).add(14, 'days').format('l');

  return { code, czLong, czShort, czShortPlus14 };
}

/* https://momentjs.com/ */
/* https://www.superfaktura.cz/blog/nalezitosti-faktury-co-musi-obsahovat-faktura/ */

// ---------- Uložení odběratelé ----------
// Úložiště je oddělené (load/save), aby šlo později vyměnit třeba za PHP + JSON na serveru.
const odberateleStore = {
  key: 'faktura.odberatele',
  load() {
    try {
      const data = JSON.parse(localStorage.getItem(this.key) || '[]');
      return Array.isArray(data) ? data.filter((o) => typeof o?.text === 'string') : [];
    } catch {
      return [];
    }
  },
  save(list) {
    localStorage.setItem(this.key, JSON.stringify(list));
  },
};
const LAST_KEY = 'faktura.posledniOdberatel';

function setupOdberatele() {
  const select = document.querySelector('#odberatelSelect');
  const btnSave = document.querySelector('#odberatelSave');
  const btnDelete = document.querySelector('#odberatelDelete');
  const btnExport = document.querySelector('#odberatelExport');
  const btnImport = document.querySelector('#odberatelImport');
  const fileInput = document.querySelector('#odberatelFile');
  const msg = document.querySelector('#odberatelMsg');

  let list = odberateleStore.load();
  const nameOf = (text) => text.trim().split('\n')[0].trim();
  const sortList = () => list.sort((a, b) => nameOf(a.text).localeCompare(nameOf(b.text), 'cs'));

  function fill(selectedName) {
    select.innerHTML = '';
    select.add(new Option('— nový odběratel —', ''));
    for (const o of list) select.add(new Option(nameOf(o.text), nameOf(o.text)));
    select.value = list.some((o) => nameOf(o.text) === selectedName) ? selectedName : '';
  }

  function flash(text, isError = false) {
    msg.textContent = text;
    msg.classList.toggle('error', isError);
    clearTimeout(flash.t);
    flash.t = setTimeout(() => (msg.textContent = ''), 3000);
  }

  function persist(selectedName) {
    sortList();
    odberateleStore.save(list);
    fill(selectedName);
  }

  select.addEventListener('change', () => {
    const o = list.find((o) => nameOf(o.text) === select.value);
    odberatel.value = o ? o.text : '';
    localStorage.setItem(LAST_KEY, select.value);
    if (!o) odberatel.focus();
  });

  btnSave.addEventListener('click', () => {
    const text = odberatel.value.trim();
    if (!text) return flash('Nejdřív vyplňte odběratele.', true);
    const name = nameOf(text);
    const existing = list.find((o) => nameOf(o.text) === name);
    if (existing) existing.text = text;
    else list.push({ text });
    persist(name);
    localStorage.setItem(LAST_KEY, name);
    flash(existing ? 'Aktualizováno' : 'Uloženo');
  });

  btnDelete.addEventListener('click', () => {
    const name = select.value;
    if (!name) return flash('Vyberte odběratele, kterého chcete smazat.', true);
    if (!confirm(`Smazat odběratele „${name}“?`)) return;
    list = list.filter((o) => nameOf(o.text) !== name);
    persist('');
    flash('Smazáno');
  });

  btnExport.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(list, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'odberatele.json';
    a.click();
    URL.revokeObjectURL(a.href);
  });

  btnImport.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    fileInput.value = '';
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!Array.isArray(data)) throw new Error('soubor neobsahuje seznam');
      let added = 0;
      for (const o of data) {
        if (typeof o?.text !== 'string' || !o.text.trim()) continue;
        const text = o.text.trim();
        const existing = list.find((x) => nameOf(x.text) === nameOf(text));
        if (existing) existing.text = text;
        else (list.push({ text }), added++);
      }
      persist(select.value);
      flash(`Importováno, nových: ${added}`);
    } catch (err) {
      flash('Import se nepovedl: ' + err.message, true);
    }
  });

  // Po spuštění předvyplnit naposledy použitého odběratele.
  sortList();
  const last = localStorage.getItem(LAST_KEY);
  const lastO = list.find((o) => nameOf(o.text) === last);
  if (lastO) odberatel.value = lastO.text;
  fill(lastO ? last : '');
}

// Náhled A4 zmenšený tak, aby se vešel do pravého sloupce.
function setupPreviewScaling() {
  const fit = () => {
    const cs = getComputedStyle(previewPane);
    const available =
      previewPane.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    if (available <= 0) return; // na mobilu je náhled skrytý
    const scale = Math.min(1, available / page.offsetWidth);
    previewScaler.style.transform = `scale(${scale})`;
    previewScaler.style.height = `${page.offsetHeight * scale}px`;
  };
  new ResizeObserver(fit).observe(previewPane);
  fit();
}

// <číslo>_<zpráva pro příjemce>.pdf – znaky nepovolené v názvech souborů se vyhodí.
function pdfFileName() {
  const code = parseDate(date).code;
  const zprava = nazev.value
    .replace(/[\\/:*?"<>|\x00-\x1f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\.+$/, '');
  return zprava ? `${code}_${zprava}.pdf` : `${code}.pdf`;
}

// ---------- PDF (pdfmake, skutečný text) ----------
// Rozvržení kopíruje CSS stránky faktury (styles.css, sekce „Stránka faktury“).
// Rozměry jsou psané v CSS pixelech jako v náhledu a převádějí se na body (1 px = 0,75 pt).
// Při změně vzhledu faktury je potřeba upravit obojí.

const PDFMAKE_SRC = 'https://cdnjs.cloudflare.com/ajax/libs/pdfmake/0.2.20/pdfmake.min.js';
const PDFMAKE_SRI =
  'sha512-3UPyJyVWGE3fxbMXeKW+XANfpCDOZPZUYKnkjr3oMnNR12pM21HQW6qkDzFfx/F5RjT6GC9Y4sdhlqiN95Q6Bw==';

const PX = 0.75;

// Rozvržení vychází ze Segoe UI (systémové písmo Windows, ve kterém je náhled):
// CSS „line-height: normal“ = (2210 + 514) / 2048 = 1,3301 em, účaří 2210 / 2048 = 1,0791 em od horní hrany řádku.
const SEGOE_LINE = 1.3301;
const SEGOE_BASELINE = 1.0791;

// pdfmake počítá výšku řádku a účaří z hhea metrik písma; z nich se dopočítá
// násobek výšky řádku a posun účaří, aby PDF sedělo na rozvržení náhledu.
function pdfFontFrom(family, vfs, normal, bold, m) {
  const asc = m.asc / m.upm;
  const desc = m.desc / m.upm;
  return {
    family,
    vfs,
    fonts: { [family]: { normal, bold, italics: normal, bolditalics: bold } },
    lineHeight: SEGOE_LINE / (asc + desc),
    baseline: SEGOE_BASELINE - asc,
  };
}

function loadScript(src, integrity) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    if (integrity) {
      s.integrity = integrity;
      s.crossOrigin = 'anonymous';
      s.referrerPolicy = 'no-referrer';
    }
    s.onload = resolve;
    s.onerror = () => reject(new Error(`nepodařilo se načíst ${src}`));
    document.head.appendChild(s);
  });
}

let pdfLibsPromise;
function loadPdfLibs() {
  // pdfmake má 1,4 MB – načítá se až při prvním uložení PDF.
  pdfLibsPromise ??= (window.pdfMake ? Promise.resolve() : loadScript(PDFMAKE_SRC, PDFMAKE_SRI)).catch(
    (err) => {
      pdfLibsPromise = null;
      throw err;
    }
  );
  return pdfLibsPromise;
}

function toBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(s);
}

// Segoe UI z Windows přes Local Font Access API (Chrome, Edge). Na web ho přibalit nesmíme,
// ale jeho licence dovoluje vložit ho do dokumentu – stejně jako dřív tisk do PDF z prohlížeče.
// Prohlížeč se poprvé zeptá, zda stránka smí používat písma v počítači.
async function localSegoeUI() {
  if (!('queryLocalFonts' in window)) return null;
  const found = await window.queryLocalFonts({ postscriptNames: ['SegoeUI', 'SegoeUI-Bold'] });
  const regular = found.find((f) => f.postscriptName === 'SegoeUI');
  const bold = found.find((f) => f.postscriptName === 'SegoeUI-Bold');
  if (!regular || !bold) return null;
  const data = async (f) => toBase64(await (await f.blob()).arrayBuffer());
  const vfs = { 'segoeui.ttf': await data(regular), 'segoeuib.ttf': await data(bold) };
  return pdfFontFrom('SegoeUI', vfs, 'segoeui.ttf', 'segoeuib.ttf', { asc: 2210, desc: 514, upm: 2048 });
}

// Záloha: Open Sans (OFL), přibalené ve fonts/opensans-vfs.js.
async function openSans() {
  if (!window.OPENSANS_VFS) await loadScript('fonts/opensans-vfs.js');
  return pdfFontFrom('OpenSans', window.OPENSANS_VFS, 'opensans.ttf', 'opensans-bold.ttf', {
    asc: 2189,
    desc: 600,
    upm: 2048,
  });
}

let pdfFontPromise;
function loadPdfFont() {
  pdfFontPromise ??= localSegoeUI()
    .catch((err) => {
      console.warn('Segoe UI není k dispozici, použije se Open Sans:', err);
      return null;
    })
    .then((font) => font || openSans())
    .catch((err) => {
      pdfFontPromise = null;
      throw err;
    });
  return pdfFontPromise;
}

async function qrDataUrl() {
  const res = await fetch(qrUrl());
  if (!res.ok) throw new Error(`QR kód se nepodařilo načíst (${res.status})`);
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error('QR kód se nepodařilo přečíst'));
    r.readAsDataURL(blob);
  });
}

function buildPdfDoc(qrImage, font) {
  const d = parseDate(date);
  const polozkaText = polozka.value.replace(/\s+/g, ' ').trim(); // HTML mezery slučuje

  // Okraje [vlevo, nahoře, vpravo, dole] v px; posun účaří podle velikosti písma.
  // nudge = jemné doladění proti náhledu v px (prohlížeč zaokrouhluje výšky řádků),
  // změřeno porovnáním polohy textu v PDF a v náhledu; celkovou výšku bloku nemění.
  const margin = (sizePx, top, bottom, nudge = 0) => {
    const shift = font.baseline * sizePx + nudge;
    return [0, (top + shift) * PX, 0, (bottom - shift) * PX];
  };
  const shift14 = font.baseline * 14 + 0.7;

  return {
    pageSize: 'A4',
    pageMargins: Array(4).fill(1.5 * 28.3465), // padding: 1.5cm
    info: { title: `Faktura ${d.code}`, author: 'Pavel Karafiát' },
    defaultStyle: {
      font: font.family,
      fontSize: 14 * PX,
      lineHeight: font.lineHeight,
      color: 'black',
      // Bez ligatur: „fi“ by se při kopírování z PDF ztratilo (Karafiát → Karafát).
      fontFeatures: { liga: false, clig: false },
    },
    content: [
      // h1: 45px, tučně, margin 30px (0.67em) nahoře i dole
      { text: `Faktura ${d.code}`, fontSize: 45 * PX, bold: true, margin: margin(45, 30, 30, 0.2) },

      // .polozka: šedé pole, padding 15px, margin-bottom 15px
      {
        table: { widths: ['*'], body: [[{ text: polozkaText || ' ' }]] },
        layout: {
          fillColor: () => '#d6d6d6',
          hLineWidth: () => 0,
          vLineWidth: () => 0,
          paddingLeft: () => 15 * PX,
          paddingRight: () => 15 * PX,
          paddingTop: () => (15 + shift14) * PX,
          paddingBottom: () => (15 - shift14) * PX,
        },
        margin: [0, 0, 0, 15 * PX],
      },

      // .castka: font-size large (18px), tučně, margin-bottom 30px
      {
        text: `Celkem k úhradě: ${castka.value} Kč.`,
        fontSize: 18 * PX,
        bold: true,
        margin: margin(18, 0, 30, 0.4),
      },

      // .qrcode: šířka 180px, margin-left −10px; pod ním 30px + mezera pod obrázkem v řádku
      { image: qrImage, width: 180 * PX, margin: [-10 * PX, 0, 0, 33 * PX] },

      // .flexwrapp: dva sloupce po 200px
      {
        columns: [
          {
            width: 200 * PX,
            text: ['Datum vystavení:\n', { text: 'Datum splatnosti:\n', bold: true }, 'Bankovní účet:'],
          },
          {
            width: 200 * PX,
            text: [`${d.czShort}\n`, { text: `${d.czShortPlus14}\n`, bold: true }, accountID],
          },
        ],
        columnGap: 0,
        margin: margin(14, 0, 0, 1.1),
      },

      // .textwrap: odběratel / dodavatel, white-space: pre, <p> margin 14px
      {
        columns: [
          { width: 200 * PX, text: `ODBĚRATEL:\n${odberatel.value}`, preserveLeadingSpaces: true },
          { width: 200 * PX, text: `DODAVATEL:\n${dodavatel}`, preserveLeadingSpaces: true },
        ],
        columnGap: 0,
        margin: margin(14, 14, 14, 1.2),
      },

      // .footer: šedá, font-size small (13px), margin-top 50px
      {
        text: `Vystavil Pavel Karafiát | +420 604 651788 | pk@pavelkarafiat.cz | ${d.czLong}`,
        fontSize: 13 * PX,
        color: '#808080',
        margin: margin(13, 50, 0, 1.3),
      },
    ],
  };
}

async function createInvoicePdf() {
  // loadPdfFont první: dotaz na místní písma musí proběhnout hned po kliknutí.
  const [font, qrImage] = await Promise.all([loadPdfFont(), qrDataUrl(), loadPdfLibs()]);
  return pdfMake.createPdf(buildPdfDoc(qrImage, font), null, font.fonts, font.vfs);
}

async function savePdf() {
  renderPage();
  button.disabled = true;
  const label = button.textContent;
  button.textContent = 'Generuji PDF…';

  try {
    const pdf = await createInvoicePdf();
    await new Promise((resolve) => pdf.download(pdfFileName(), resolve));
  } catch (err) {
    console.error(err);
    alert('PDF se nepodařilo vygenerovat: ' + err.message);
  } finally {
    button.disabled = false;
    button.textContent = label;
  }
}

// ---------- Start ----------
setupOdberatele();
renderPage();
setupPreviewScaling();
