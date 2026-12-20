import { SELLER } from "@/lib/seller";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://wellbotany.pl";

// DESIGN.md tokens converted from OKLCH: mail clients only take hex
export const EMAIL_COLORS = {
  teal: "#007f59",
  tealDeep: "#006648",
  mint: "#dff4ec",
  // surface-muted: info boxes, like the site's rounded-xl bg-muted notes
  panel: "#ebf4f2",
  // near-white on the site; a step darker here because Gmail drops the card shadow
  page: "#f4f8f7",
  ink: "#121815",
  text: "#121815",
  muted: "#576764",
  border: "#dee7e5",
} as const;

const C = EMAIL_COLORS;
// Onest / Plus Jakarta Sans load only in Apple Mail; the rest fall back to system fonts
const HEADING_FONT =
  "Onest,'Plus Jakarta Sans',-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const BODY_FONT = "'Plus Jakarta Sans',-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Mail clients drop <style> blocks unevenly, so every tag gets its style inline.
// A style already on the tag comes after the default and wins.
// Site type scale: body Jakarta 16/1.6, section titles Jakarta 600 16, lists and
// tables text-sm 14. Onest only on the H1, as PageTitle does.
const DEFAULT_STYLES: Record<string, string> = {
  p: `margin:0 0 16px;font-size:16px;line-height:1.6;color:${C.ink}`,
  h2: `margin:32px 0 12px;font-family:${BODY_FONT};font-size:16px;line-height:1.4;font-weight:600;color:${C.ink}`,
  ul: `margin:0 0 16px;padding-left:20px;font-size:16px;line-height:1.6;color:${C.ink}`,
  li: "margin:0 0 4px",
  a: `color:${C.teal};text-decoration:underline;text-underline-offset:2px`,
  table: "border-collapse:collapse",
  td: `font-size:14px;line-height:1.5;color:${C.ink};vertical-align:top`,
  strong: `font-weight:600;color:${C.ink}`,
};

function inlineDefaults(html: string): string {
  return html.replace(
    /<(p|h2|ul|li|a|table|td|strong)(\s[^>]*)?>/g,
    (_tag, name: string, attrs = "") => {
      const base = DEFAULT_STYLES[name];
      const style = /\sstyle="([^"]*)"/.exec(attrs);
      if (style) return `<${name}${attrs.replace(style[0], ` style="${base};${style[1]}"`)}>`;
      return `<${name}${attrs} style="${base}">`;
    },
  );
}

/** Pill button that survives Outlook: the colour sits on the cell, not only on the link. */
export function button(
  href: string,
  label: string,
  variant: "primary" | "secondary" = "primary",
): string {
  const bg = variant === "primary" ? C.teal : C.mint;
  const fg = variant === "primary" ? "#ffffff" : C.ink;
  // Cta md: 44 px pill, text-sm 600
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0"><tr>
    <td style="border-radius:999px;background:${bg}">
      <a href="${href}" style="display:inline-block;padding:15px 24px;border-radius:999px;background:${bg};color:${fg};font-family:${BODY_FONT};font-size:14px;font-weight:600;line-height:14px;text-decoration:none">${label}</a>
    </td></tr></table>`;
}

/** Muted box for what the reader acts on: bank details, pickup point, a statement. Text-sm inside. */
export function panel(html: string): string {
  const small = html.replace(/<p style="/g, '<p style="font-size:14px;line-height:1.6;');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px">
    <tr><td style="padding:14px 18px;border-radius:16px;background:${C.panel}">${small}</td></tr></table>`;
}

/** Label over value inside a panel (bank details, parcel): each pair sits tight, pairs apart. */
export function details(rows: [label: string, value: string][]): string {
  const tr = rows
    .map(
      ([label, value], i) =>
        `<tr><td style="padding:${i ? "10px" : "0"} 0 0"><div style="font-size:13px;line-height:1.4;color:${C.muted}">${label}</div><div style="font-size:15px;line-height:1.45;font-weight:600;color:${C.ink}">${value}</div></td></tr>`,
    )
    .join("");
  return panel(
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${tr}</table>`,
  );
}

/** A code to copy: discount code, login code. */
export function codeBlock(code: string, letterSpacing = 3): string {
  return panel(
    `<p style="margin:6px 0;text-align:center;font-family:${HEADING_FONT};font-size:26px;font-weight:700;letter-spacing:${letterSpacing}px;color:${C.ink}">${code}</p>`,
  );
}

/** Small grey print under the main message. */
export function note(html: string): string {
  return `<p style="margin:24px 0 0;font-size:13px;line-height:1.55;color:${C.muted}">${html}</p>`;
}

/** One line of a price summary: label left, amount right. */
export function priceRow(
  label: string,
  amount: string,
  opts: { strong?: boolean; topBorder?: boolean } = {},
): string {
  const border = opts.topBorder ? `border-top:1px solid ${C.border};` : "";
  const pad = opts.topBorder ? "padding:12px 0 4px;" : "padding:4px 0;";
  const weight = opts.strong ? "font-weight:600;font-size:16px;" : `color:${C.muted};`;
  return `<tr><td style="${pad}${border}${weight}">${label}</td><td style="${pad}${border}${weight}text-align:right;white-space:nowrap">${amount}</td></tr>`;
}

export function priceTable(rows: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 8px">${rows}</table>`;
}

const STEPS = ["Przyjęte", "Opłacone", "Wysłane", "Doręczone"] as const;
export type OrderStep = (typeof STEPS)[number];

/** Order progress: done steps teal, the current one bold, the rest grey. */
export function progress(current: OrderStep, labels: readonly string[] = STEPS): string {
  const at = STEPS.indexOf(current);
  const cells = labels
    .map((label, i) => {
      const done = i <= at;
      const bar = done ? C.teal : C.border;
      const color = i <= at ? C.ink : C.muted;
      const weight = i === at ? "600" : "400";
      return `<td width="25%" style="padding:0 3px;vertical-align:top">
        <div style="height:6px;border-radius:999px;background:${bar};font-size:0;line-height:0">&nbsp;</div>
        <div style="padding-top:8px;font-size:12px;line-height:1.3;font-weight:${weight};color:${color}">${label}</div>
      </td>`;
    })
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 24px"><tr>${cells}</tr></table>`;
}

/** Numbered "what happens next" list. */
export function steps(items: string[]): string {
  const rows = items
    .map(
      (text, i) => `<tr>
      <td width="34" style="padding:0 0 12px;vertical-align:top">
        <div style="width:24px;height:24px;border-radius:999px;background:${C.mint};color:${C.tealDeep};font-size:13px;font-weight:600;line-height:24px;text-align:center">${i + 1}</div>
      </td>
      <td style="padding:2px 0 12px;font-size:15px">${text}</td></tr>`,
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 4px">${rows}</table>`;
}

type LayoutOptions = {
  /** Grey line inbox lists show after the subject */
  preheader?: string;
  /** Shop-inbox mail: no shop links in the footer */
  internal?: boolean;
};

function helpBlock(): string {
  return `<tr><td style="padding:14px 0 0">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td style="padding:20px 28px;border-radius:22px;background:${C.mint}">
        <p style="margin:0 0 4px;font-size:16px;line-height:1.4;font-weight:600;color:${C.ink}">Masz pytania?</p>
        <p style="margin:0;font-size:14px;line-height:1.6;color:${C.ink}">Odpowiedz na tę wiadomość albo zadzwoń: <a href="tel:${SELLER.phone.replace(/\s/g, "")}" style="color:${C.tealDeep};font-weight:600;text-decoration:none;white-space:nowrap">${SELLER.phone}</a> (${SELLER.hours}).</p>
      </td></tr></table>
  </td></tr>`;
}

export function layout(title: string, body: string, opts: LayoutOptions = {}): string {
  const preheader = opts.preheader
    ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${escapeHtml(opts.preheader)}</div>`
    : "";
  const footerLinks = opts.internal
    ? ""
    : `<p style="margin:0 0 8px;font-size:13px;line-height:1.6;color:${C.muted}">
        <a href="${SITE}" style="color:${C.muted};text-decoration:underline">Sklep</a> ·
        <a href="${SITE}/kontakt" style="color:${C.muted};text-decoration:underline">Kontakt</a> ·
        <a href="${SITE}/zwroty" style="color:${C.muted};text-decoration:underline">Zwroty i reklamacje</a>
      </p>
`;

  return `<!DOCTYPE html>
<html lang="pl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${title}</title>
<link href="https://fonts.googleapis.com/css2?family=Onest:wght@700&family=Plus+Jakarta+Sans:wght@400;600&display=swap" rel="stylesheet">
</head>
<body style="margin:0;padding:0;background:${C.page}">
${preheader}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.page}">
  <tr><td align="center" style="padding:28px 12px 36px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;font-family:${BODY_FONT}">
      <tr><td style="padding:0 8px 20px">
        <a href="${SITE}" style="text-decoration:none"><img src="${SITE}/branding/logo-email.png" width="150" height="26" alt="Well Botany" style="display:block;border:0;width:150px;height:auto"></a>
      </td></tr>
      <tr><td style="padding:32px 28px 16px;border-radius:22px;background:#ffffff;box-shadow:0 1px 2px rgba(31,48,42,0.05),0 4px 12px rgba(31,48,42,0.06)">
        <h1 style="margin:0 0 16px;font-family:${HEADING_FONT};font-size:26px;line-height:1.2;font-weight:700;letter-spacing:-0.025em;color:${C.ink}">${title}</h1>
        ${inlineDefaults(body)}
      </td></tr>
      ${opts.internal ? "" : helpBlock()}
      <tr><td style="padding:22px 8px 0">
        ${footerLinks}
        <p style="margin:0;font-size:12px;line-height:1.6;color:${C.muted}">Well Botany · ${SELLER.shortName}, ${SELLER.address}</p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;
}
