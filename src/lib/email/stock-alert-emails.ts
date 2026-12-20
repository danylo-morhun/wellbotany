import { cancelAlertUrl, confirmAlertUrl } from "@/features/stock-alerts/lib/link";
import { EMAIL_FROM, resendClient, sendEmail } from "./client";
import { button, escapeHtml, layout, note } from "./layout";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://wellbotany.pl";

type Alert = { id: string; email: string; product: string };

export async function sendStockAlertConfirmEmail(alert: Alert): Promise<void> {
  const resend = resendClient();
  if (!resend) return;

  const body = `
    <p>Poproszono o powiadomienie, gdy produkt <strong>${escapeHtml(alert.product)}</strong> wróci do sprzedaży.</p>
    <p>Potwierdź, że to Ty — wtedy wyślemy jedną wiadomość, gdy tylko będzie dostępny.</p>
    ${button(confirmAlertUrl(alert.id), "Potwierdzam")}
    ${note(`To nie Ty? Zignoruj tę wiadomość — bez potwierdzenia nic więcej nie wyślemy, a adres usuniemy po 7 dniach. Po potwierdzeniu możesz w każdej chwili <a href="${cancelAlertUrl(alert.id)}" style="color:#576764">anulować powiadomienie</a>.`)}`;

  await sendEmail(resend, {
    from: EMAIL_FROM,
    to: alert.email,
    subject: "Potwierdź powiadomienie o dostępności",
    html: layout("Potwierdź powiadomienie", body),
  });
}

export async function sendBackInStockEmail(alert: Alert & { slug: string }): Promise<void> {
  const resend = resendClient();
  if (!resend) return;

  const url = `${SITE_URL}/produkt/${encodeURIComponent(alert.slug)}?utm_source=powiadomienie&utm_medium=email&utm_campaign=dostepnosc`;
  const body = `
    <p>Produkt <strong>${escapeHtml(alert.product)}</strong> jest znów dostępny w Well Botany.</p>
    <p>Liczba sztuk może być ograniczona.</p>
    ${button(url, "Zobacz produkt")}
    ${note(`To jednorazowe powiadomienie, o które prosiłeś/aś — więcej wiadomości o tym produkcie nie wyślemy, a Twój adres usunęliśmy z listy oczekujących.`)}`;

  await sendEmail(resend, {
    from: EMAIL_FROM,
    to: alert.email,
    subject: `Znów dostępny: ${alert.product}`,
    html: layout("Produkt wrócił do sprzedaży", body),
  });
}
