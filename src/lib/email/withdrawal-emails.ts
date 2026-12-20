import { formatReceivedAt, withdrawalStatement } from "@/features/withdrawal/lib/statement";
import { prisma } from "@/lib/prisma";
import { SELLER } from "@/lib/seller";
import { EMAIL_FROM, resendClient, sendEmail, shopInbox } from "./client";
import { escapeHtml, layout, panel } from "./layout";

/**
 * Acknowledgement on a durable medium with the statement and its date and time
 * (UPK art. 30 ust. 4; Dyr. 2011/83 art. 11a ust. 3), plus a note to the shop inbox.
 */
export async function sendWithdrawalEmails(withdrawalId: string): Promise<void> {
  const resend = resendClient();
  if (!resend) return;

  const withdrawal = await prisma.withdrawal.findUnique({
    where: { id: withdrawalId },
    select: {
      name: true,
      email: true,
      items: true,
      createdAt: true,
      order: { select: { id: true, orderNumber: true } },
    },
  });
  if (!withdrawal) return;

  const { orderNumber } = withdrawal.order;
  const receivedAt = formatReceivedAt(withdrawal.createdAt);
  const statement = escapeHtml(
    withdrawalStatement({ name: withdrawal.name, orderNumber, items: withdrawal.items }),
  );

  const customerBody = `
    <p>Potwierdzamy otrzymanie Twojego oświadczenia o odstąpieniu od umowy.</p>
    <p>Data i godzina otrzymania: <strong>${receivedAt}</strong></p>
    ${panel(`<p style="margin:0">${statement}</p>`)}
    <h2>Co dalej</h2>
    <p>Odeślij towar na adres ${SELLER.legalName}, ${SELLER.address} w ciągu 14 dni od dziś. Bezpośredni koszt odesłania ponosisz Ty.</p>
    <p>Zwrócimy wszystkie płatności, w tym koszt dostawy (do wysokości najtańszego zwykłego sposobu dostawy), nie później niż 14 dni od otrzymania tego oświadczenia, tą samą metodą płatności. Możemy wstrzymać się ze zwrotem do czasu otrzymania towaru lub dowodu jego odesłania.</p>
    <p>Pytania? Odpowiedz na tę wiadomość lub napisz na ${SELLER.email}.</p>
  `;

  const shopBody = `
    <p>Zamówienie: <strong style="white-space:nowrap">${orderNumber}</strong> · otrzymano ${receivedAt}</p>
    ${panel(`<p style="margin:0">${statement}</p>`)}
    <p>Klient: ${escapeHtml(withdrawal.name)}, ${escapeHtml(withdrawal.email)}</p>
    <p>Zwrot płatności: do 14 dni od dziś (art. 32 ustawy o prawach konsumenta).</p>
  `;

  await Promise.all([
    sendEmail(resend, {
      from: EMAIL_FROM,
      to: withdrawal.email,
      replyTo: SELLER.email,
      subject: `Potwierdzenie odstąpienia od umowy — zamówienie ${orderNumber}`,
      html: layout("Otrzymaliśmy Twoje odstąpienie od umowy", customerBody),
    }),
    sendEmail(resend, {
      from: EMAIL_FROM,
      to: shopInbox(),
      replyTo: withdrawal.email,
      subject: `Odstąpienie od umowy — ${orderNumber}`,
      html: layout("Odstąpienie od umowy", shopBody, { internal: true }),
    }),
  ]);
}
