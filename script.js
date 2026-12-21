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

async function savePdf() {
  renderPage();
  button.disabled = true;
  const label = button.textContent;
  button.textContent = 'Generuji PDF…';

  // Vykreslujeme nezmenšenou kopii stránky mimo obrazovku
  // (náhled je zmenšený, na mobilu dokonce skrytý).
  const holder = document.createElement('div');
  holder.className = 'pdf-render';
  const clone = page.cloneNode(true);
  holder.appendChild(clone);
  document.body.appendChild(holder);

  try {
    await Promise.all(
      [...clone.querySelectorAll('img')].map((img) =>
        img.complete ? null : new Promise((r) => (img.onload = img.onerror = r))
      )
    );
    const canvas = await html2canvas(clone, {
      scale: 3,
      useCORS: true,
      backgroundColor: '#ffffff',
    });
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297);
    pdf.setProperties({ title: `Faktura ${parseDate(date).code}` });
    pdf.save(pdfFileName());
  } catch (err) {
    console.error(err);
    alert('PDF se nepodařilo vygenerovat: ' + err.message);
  } finally {
    holder.remove();
    button.disabled = false;
    button.textContent = label;
  }
}

// ---------- Start ----------
setupOdberatele();
renderPage();
setupPreviewScaling();
