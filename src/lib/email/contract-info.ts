import { readFile } from "node:fs/promises";
import { join } from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, type PDFFont, type PDFPage, rgb } from "pdf-lib";
import { SELLER } from "@/lib/seller";
import { button, EMAIL_COLORS } from "./layout";

const SITE = "https://wellbotany.pl";

export function withdrawUrl(orderNumber: string): string {
  return `${SITE}/odstapienie?zamowienie=${encodeURIComponent(orderNumber)}`;
}

/** A paragraph; `bold` renders as a sub-heading inside the section. */
type Block = string | { bold: string };
type Section = { title: string; blocks: Block[] };

/**
 * Contract information that must reach the buyer on a durable medium with the
 * order confirmation (UPK art. 21 ust. 1 → art. 12 ust. 1). It travels as a PDF
 * attached to that e-mail: the attachment is part of the message on the
 * buyer's mail server, so it is a durable medium like the body. The withdrawal
 * notice follows the statutory template (zał. 1, so art. 13 covers pkt 9–11)
 * and the form follows zał. 2. A link to the site isn't a durable medium.
 */
export function contractInfoSections(orderNumber: string): Section[] {
  return [
    {
      title: "Sprzedawca",
      blocks: [
        `${SELLER.legalName}, ${SELLER.registry}, ${SELLER.address}, e-mail: ${SELLER.email}, tel. ${SELLER.phone}`,
      ],
    },
    {
      title: "Płatność i dostawa",
      blocks: [
        "Ceny zawierają podatek VAT. Przy płatności z góry prosimy o wpłatę w ciągu 3 dni roboczych od złożenia zamówienia. Zamówienie wysyłamy w ciągu 2 dni roboczych od zaksięgowania płatności; przewoźnik doręcza je zwykle w 1–2 dni robocze od nadania. Dostawa wyłącznie na terenie Polski.",
      ],
    },
    {
      title: "Prawo odstąpienia od umowy",
      blocks: [
        `Formularz online dla tego zamówienia: ${withdrawUrl(orderNumber)}`,
        "Mają Państwo prawo odstąpić od niniejszej umowy w terminie 14 dni bez podania jakiejkolwiek przyczyny.",
        "Termin do odstąpienia od umowy wygasa po upływie 14 dni od dnia, w którym weszli Państwo w posiadanie towaru lub w którym osoba trzecia inna niż przewoźnik i wskazana przez Państwa weszła w posiadanie towaru.",
        `Aby skorzystać z prawa odstąpienia od umowy, muszą Państwo poinformować nas (${SELLER.legalName}, ${SELLER.address}, tel. ${SELLER.phone}, e-mail: ${SELLER.email}) o swojej decyzji o odstąpieniu od niniejszej umowy w drodze jednoznacznego oświadczenia (na przykład pismo wysłane pocztą lub pocztą elektroniczną). Mogą Państwo skorzystać z wzoru formularza odstąpienia od umowy, jednak nie jest to obowiązkowe.`,
        `Mogą Państwo również wypełnić i przesłać formularz odstąpienia od umowy lub jakiekolwiek inne jednoznaczne oświadczenie drogą elektroniczną na naszej stronie internetowej ${SITE}/odstapienie. Jeżeli skorzystają Państwo z tej możliwości, prześlemy Państwu niezwłocznie potwierdzenie otrzymania informacji o odstąpieniu od umowy na trwałym nośniku (np. pocztą elektroniczną).`,
        "Aby zachować termin do odstąpienia od umowy, wystarczy, aby wysłali Państwo informację dotyczącą wykonania przysługującego Państwu prawa odstąpienia od umowy przed upływem terminu do odstąpienia od umowy.",
        { bold: "Skutki odstąpienia od umowy" },
        "W przypadku odstąpienia od niniejszej umowy zwracamy Państwu wszystkie otrzymane od Państwa płatności, w tym koszty dostarczenia towaru (z wyjątkiem dodatkowych kosztów wynikających z wybranego przez Państwa sposobu dostarczenia innego niż najtańszy zwykły sposób dostarczenia oferowany przez nas), niezwłocznie, a w każdym przypadku nie później niż 14 dni od dnia, w którym zostaliśmy poinformowani o Państwa decyzji o wykonaniu prawa odstąpienia od niniejszej umowy. Zwrotu płatności dokonamy przy użyciu takich samych sposobów płatności, jakie zostały przez Państwa użyte w pierwotnej transakcji, chyba że wyraźnie zgodziliście się Państwo na inne rozwiązanie; w każdym przypadku nie poniosą Państwo żadnych opłat w związku z tym zwrotem. Możemy wstrzymać się ze zwrotem płatności do czasu otrzymania towaru lub do czasu dostarczenia nam dowodu jego odesłania, w zależności od tego, które zdarzenie nastąpi wcześniej.",
        `Proszę odesłać lub przekazać nam towar na adres ${SELLER.address} niezwłocznie, a w każdym razie nie później niż 14 dni od dnia, w którym poinformowali nas Państwo o odstąpieniu od niniejszej umowy. Termin jest zachowany, jeżeli odeślą Państwo towar przed upływem terminu 14 dni.`,
        "Będą Państwo musieli ponieść bezpośrednie koszty zwrotu towarów.",
        "Odpowiadają Państwo tylko za zmniejszenie wartości towaru wynikające z korzystania z niego w sposób inny niż było to konieczne do stwierdzenia charakteru, cech i funkcjonowania towaru.",
        "Prawo odstąpienia nie przysługuje, jeśli towar dostarczony w zapieczętowanym opakowaniu (np. z fabryczną plombą lub folią), którego po otwarciu nie można zwrócić ze względu na ochronę zdrowia lub ze względów higienicznych, został otwarty po dostarczeniu (art. 38 pkt 5 ustawy o prawach konsumenta), a także w innych przypadkach z §8 regulaminu.",
      ],
    },
    {
      title: "Wzór formularza odstąpienia od umowy",
      blocks: [
        "(formularz ten należy wypełnić i odesłać tylko w przypadku chęci odstąpienia od umowy)",
        `– Adresat: ${SELLER.legalName}, ${SELLER.address}, ${SELLER.email}`,
        "– Ja/My(*) niniejszym informuję/informujemy(*) o moim/naszym odstąpieniu od umowy sprzedaży następujących towarów: ……………………………………………",
        "– Data zawarcia umowy(*)/odbioru(*): ……………………………………………",
        "– Imię i nazwisko konsumenta(-ów): ……………………………………………",
        "– Adres konsumenta(-ów): ……………………………………………",
        "– Podpis konsumenta(-ów) (tylko jeżeli formularz jest przesyłany w wersji papierowej): ……………………………………………",
        "– Data: ……………………………………………",
        "(*) Niepotrzebne skreślić.",
      ],
    },
    {
      title: "Reklamacje",
      blocks: [
        `Odpowiadamy za zgodność towaru z umową przez 2 lata od dostarczenia. Reklamację złożysz e-mailem na ${SELLER.email} lub pocztą na ${SELLER.address}; odpowiemy w ciągu 14 dni. Możesz też skorzystać z bezpłatnej pomocy miejskiego lub powiatowego rzecznika konsumentów albo Wojewódzkiego Inspektoratu Inspekcji Handlowej (polubowne.uokik.gov.pl).`,
        `Pełne warunki: regulamin sklepu ${SITE}/regulamin, zwroty i reklamacje ${SITE}/zwroty.`,
      ],
    },
  ];
}

export function contractInfoFilename(orderNumber: string): string {
  return `Informacje-o-umowie-${orderNumber}.pdf`;
}

/** Short block in the confirmation body; the full text is in the attached PDF. */
export function contractInfoSummaryHtml(orderNumber: string): string {
  const muted = `style="font-size:13px;line-height:1.55;color:${EMAIL_COLORS.muted}"`;
  return `
    <div style="margin:28px 0 0;border-top:1px solid ${EMAIL_COLORS.border}"></div>
    <h2>Masz 14 dni na odstąpienie od umowy</h2>
    <p>Bez podania przyczyny, licząc od dnia odbioru paczki. Wystarczy formularz online:</p>
    ${button(withdrawUrl(orderNumber), "Odstąp od umowy", "secondary")}
    <p ${muted}>Pełne pouczenie o odstąpieniu, wzór formularza, zasady reklamacji i dane sprzedawcy
    znajdziesz w załączniku <strong>${contractInfoFilename(orderNumber)}</strong>. Zachowaj tę wiadomość.</p>
    <p ${muted}>Sprzedawca: ${SELLER.legalName}, ${SELLER.registry}, ${SELLER.address}.</p>`;
}

/** Full text as HTML: the fallback when the PDF can't be built. */
function contractInfoFullHtml(orderNumber: string): string {
  const muted = `style="font-size:13px;line-height:1.55;color:${EMAIL_COLORS.muted}"`;
  return contractInfoSections(orderNumber)
    .map(
      (section) =>
        `<h2>${section.title}</h2>${section.blocks
          .map((b) =>
            typeof b === "string"
              ? `<p ${muted}>${b}</p>`
              : `<p ${muted}><strong>${b.bold}</strong></p>`,
          )
          .join("")}`,
    )
    .join("");
}

/**
 * What the confirmation carries: a short block plus the PDF attachment, or —
 * if the PDF fails — the full text in the body, so the durable-medium duty
 * is still met.
 */
export async function contractInfoAttachment(
  orderNumber: string,
  orderDate: Date,
): Promise<{ html: string; attachments?: { filename: string; content: Buffer }[] }> {
  try {
    const pdf = await contractInfoPdf(orderNumber, orderDate);
    return {
      html: contractInfoSummaryHtml(orderNumber),
      attachments: [{ filename: contractInfoFilename(orderNumber), content: Buffer.from(pdf) }],
    };
  } catch (error) {
    console.error("[email] contract info PDF failed, sending the text inline", error);
    return {
      html: `<div style="margin:28px 0 0;border-top:1px solid ${EMAIL_COLORS.border}"></div>${button(withdrawUrl(orderNumber), "Odstąp od umowy", "secondary")}${contractInfoFullHtml(orderNumber)}`,
    };
  }
}

// ── PDF ────────────────────────────────────────────────────────────────────

const FONT_DIR = join(process.cwd(), "src/lib/email/fonts");
const A4 = { width: 595.28, height: 841.89 };
const MARGIN = 56;
const INK = rgb(0.07, 0.094, 0.082);
const MUTED = rgb(0.34, 0.4, 0.39);
const TEAL = rgb(0, 0.5, 0.35);

/** The contract information as a PDF (A4, Polish glyphs via an embedded font). */
export async function contractInfoPdf(orderNumber: string, orderDate: Date): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle(`Informacje o umowie — zamówienie ${orderNumber}`);
  doc.setAuthor("Well Botany");
  doc.setLanguage("pl-PL");
  const [regular, bold] = await Promise.all([
    readFile(join(FONT_DIR, "PlusJakartaSans-Regular.ttf")).then((b) =>
      doc.embedFont(b, { subset: true }),
    ),
    readFile(join(FONT_DIR, "PlusJakartaSans-Bold.ttf")).then((b) =>
      doc.embedFont(b, { subset: true }),
    ),
  ]);

  const width = A4.width - 2 * MARGIN;
  let page: PDFPage = doc.addPage([A4.width, A4.height]);
  let y = A4.height - MARGIN;

  const newPageIfNeeded = (need: number) => {
    if (y - need < MARGIN) {
      page = doc.addPage([A4.width, A4.height]);
      y = A4.height - MARGIN;
    }
  };
  const write = (text: string, font: PDFFont, size: number, color = INK, gapAfter = 6) => {
    const lineHeight = size * 1.45;
    for (const line of wrap(text, font, size, width)) {
      newPageIfNeeded(lineHeight);
      page.drawText(line, { x: MARGIN, y: y - size, size, font, color });
      y -= lineHeight;
    }
    y -= gapAfter;
  };

  write("Well Botany", bold, 11, TEAL, 2);
  write(`Informacje o umowie — zamówienie ${orderNumber}`, bold, 17, INK, 2);
  write(
    `Data zamówienia: ${orderDate.toLocaleDateString("pl-PL", { timeZone: "Europe/Warsaw" })}`,
    regular,
    10,
    MUTED,
    14,
  );

  for (const section of contractInfoSections(orderNumber)) {
    newPageIfNeeded(40);
    y -= 6;
    write(section.title, bold, 12.5, INK, 4);
    for (const block of section.blocks) {
      if (typeof block === "string") write(block, regular, 9.5, INK, 5);
      else write(block.bold, bold, 10, INK, 3);
    }
  }
  return doc.save();
}

function wrap(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) <= maxWidth || !line) {
      line = next;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}
