# app-faktura

is running on
faktura.pavelkarafiat.cz

## Nasazení (Wedos, FTPS)

1. `npm install` (nainstaluje [basic-ftp](https://github.com/patrickjuchli/basic-ftp) – FTP klient s podporou FTPS)
2. Zkopírovat `.env.example` na `.env` a vyplnit údaje k FTP (soubor `.env` je v `.gitignore`)
3. `npm run deploy -- --dry` – vypíše, co a kam se nahraje, bez připojení
4. `npm run deploy` – nahraje `index.html`, `script.js`, `styles.css` a složku `fonts/` (záložní písmo) do `FTP_REMOTE_DIR`. K odkazům na CSS a JS v `index.html` připíše otisk obsahu (`?v=…`), protože Wedos je cachuje na 30 dní.

Vyžaduje Node.js 20.12+ (`.env` se načítá vestavěným `process.loadEnvFile`).

## Knihovny

Vše běží v prohlížeči, bez serveru a bez sestavování. Knihovny se načítají z CDN
[cdnjs](https://cdnjs.com/) s kontrolou integrity (atribut `integrity`).

| Knihovna | Verze | K čemu slouží |
|---|---|---|
| [moment.js](https://momentjs.com/) | 2.29.4 | Formátování data vystavení a výpočet data splatnosti (+14 dní), česká lokalizace. Načítá se v `index.html`. |
| [pdfmake](https://pdfmake.github.io/docs/) | 0.2.20 | Sestaví PDF se skutečným textem. Má 1,4 MB, proto se načte až při prvním kliknutí na **Uložit PDF** (`script.js`, `loadPdfLibs`). |

### Písmo

Faktura je v **Segoe UI**, systémovém písmu Windows (stejně jako dřívější faktury tištěné
z prohlížeče). Náhled ho bere ze systému přes CSS.

Do PDF se písmo musí vložit. Segoe UI je licencované a nesmí se přibalit na web, ale jeho
licence dovoluje vložení do dokumentu. Aplikace si ho proto při uložení PDF vezme z počítače
přes [Local Font Access API](https://developer.chrome.com/docs/capabilities/web-apis/local-fonts)
(Chrome, Edge na Windows). **Při prvním uložení se prohlížeč zeptá, zda stránka smí používat
písma v počítači – je potřeba povolit.**

Když Segoe UI k dispozici není (mobil, Mac, Firefox, zamítnuté oprávnění), použije se
**Open Sans** (SIL Open Font License, `fonts/opensans-vfs.js`, licence
`fonts/LICENSE-OpenSans.txt`) – podobné písmo, rozvržení stránky zůstane stejné.
Ligatury jsou v PDF vypnuté, jinak by se při kopírování ztrácelo „fi“ (Karafiát → Karafát).

### Generování PDF

Tlačítko **Uložit PDF** sestaví PDF z hodnot formuláře (`buildPdfDoc` v `script.js`).
Text v PDF je skutečný – jde označit, kopírovat, vyhledávat a účetní programy ho umí
načíst. Soubor má kolem 35 kB. QR kód se stáhne ze služby Paylibo a vloží jako obrázek.

Náhled (HTML + CSS) a PDF jsou dvě oddělená rozvržení. `buildPdfDoc` přebírá rozměry ze
stylů stránky faktury v `styles.css` (v CSS pixelech, 1 px = 0,75 pt) a vyrovnává rozdíl
v umístění účaří mezi prohlížečem a pdfmake. Změřená odchylka proti náhledu je do 0,3 px.
**Při změně vzhledu faktury je potřeba upravit obojí.**

Název souboru: `<číslo faktury>_<zpráva pro příjemce>.pdf` (znaky nepovolené v názvech
souborů se vynechají; bez zprávy jen `<číslo faktury>.pdf`).

### Ukládání odběratelů

**Kde jsou data:** jen v prohlížeči (`localStorage`, klíč `faktura.odberatele`). Na server
(Wedos) se nic neukládá – server jen poskytuje soubory aplikace.

**Co z toho plyne:**

- Každý prohlížeč a každá adresa má vlastní, oddělený seznam. Odběratelé uložení na
  `faktura.pavelkarafiat.cz` v Chromu nejsou vidět v Edge, na mobilu ani při spuštění
  aplikace lokálně (`localhost` / otevření souboru).
- Vymazáním dat prohlížeče (cookies a data webů) se seznam smaže – obnovit jde jen
  z exportu.

**Ovládání:**

- **Výběr ze seznamu** vyplní pole Odběratel. Volba „— nový odběratel —“ pole vyprázdní.
- **Uložit odběratele** – název v seznamu je první řádek textu. Existuje-li už odběratel
  se stejným názvem, přepíše se, jinak přibude nový.
- **Koš** smaže vybraného odběratele (po potvrzení).
- Při otevření aplikace se předvyplní naposledy použitý odběratel.

**Záloha a přenos:**

- **Exportovat JSON** stáhne `odberatele.json` do počítače (složka Stažené soubory).
- **Importovat JSON** načte takový soubor do prohlížeče, ve kterém je aplikace právě
  otevřená. Na server nic neposílá. Slučuje podle názvu: nové přidá, stejné přepíše,
  ostatní nechá být.
- Přenos na jiný počítač / prohlížeč: export → zkopírovat soubor → import.

**Formát souboru:**

```json
[
  { "text": "Firma s.r.o.\nUlice 23\nPraha 1, 11000\nIČ: 12345678" }
]
```

Úložiště je v `script.js` oddělené (`odberateleStore`), aby šlo později vyměnit za
serverové (např. PHP + JSON na Wedosu).

### QR platba

QR kód generuje externí služba [Paylibo](https://api.paylibo.com/) (obrázek podle čísla
účtu, částky a zprávy). Služba posílá hlavičku CORS, díky tomu se QR kód dostane i do PDF.
