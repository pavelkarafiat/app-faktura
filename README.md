# app-faktura

is running on
faktura.pavelkarafiat.cz

## Nasazení (Wedos, FTPS)

1. `npm install` (nainstaluje [basic-ftp](https://github.com/patrickjuchli/basic-ftp) – FTP klient s podporou FTPS)
2. Zkopírovat `.env.example` na `.env` a vyplnit údaje k FTP (soubor `.env` je v `.gitignore`)
3. `npm run deploy -- --dry` – vypíše, co a kam se nahraje, bez připojení
4. `npm run deploy` – nahraje `index.html`, `script.js` a `styles.css` do `FTP_REMOTE_DIR`

Vyžaduje Node.js 20.12+ (`.env` se načítá vestavěným `process.loadEnvFile`).

## Knihovny

Vše běží v prohlížeči, bez serveru a bez sestavování. Knihovny se načítají z CDN
[cdnjs](https://cdnjs.com/) (s kontrolou integrity přes atribut `integrity`) v `index.html`.

| Knihovna | Verze | K čemu slouží |
|---|---|---|
| [moment.js](https://momentjs.com/) | 2.29.4 | Formátování data vystavení a výpočet data splatnosti (+14 dní), česká lokalizace. |
| [html2canvas](https://html2canvas.hertzen.com/) | 1.4.1 | Vykreslí stránku faktury z náhledu do obrázku (canvas) ve 3× rozlišení. |
| [jsPDF](https://github.com/parallax/jsPDF) | 2.5.1 | Vloží obrázek na stránku A4 a nabídne PDF ke stažení. |

### Generování PDF

Tlačítko **Uložit PDF** vytvoří nezmenšenou kopii stránky mimo obrazovku, html2canvas ji
vyfotí a jsPDF z ní udělá jednostránkové PDF A4. PDF tedy vypadá přesně jako náhled,
ale text v něm je obrázek – nejde označit ani kopírovat.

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
