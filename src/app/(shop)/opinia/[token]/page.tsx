import type { Metadata } from "next";
import { PageContainer } from "@/components/PageContainer";
import { PageTitle } from "@/components/PageTitle";
import { ReviewForm } from "@/features/reviews/components/ReviewForm";
import { getReviewableOrder, publicName } from "@/features/reviews/lib/queries";

export const metadata: Metadata = {
  title: "Oceń zakupy",
  robots: { index: false, follow: false },
};

type Props = { params: Promise<{ token: string }> };

export default async function OpiniaPage({ params }: Props) {
  const { token } = await params;
  const order = await getReviewableOrder(token);

  return (
    <PageContainer width="2xl" className="py-10">
      <PageTitle>Oceń zakupy</PageTitle>
      {order ? (
        <>
          <p className="mt-3 text-muted-foreground">
            Zamówienie {order.orderNumber}. Oceń zakupy w naszym sklepie i kupione produkty – możesz
            wypełnić tylko część formularza. Twoja opinia pomoże innym klientom.
          </p>
          <div className="mt-8">
            <ReviewForm
              token={token}
              suggestedName={publicName(order.customerName)}
              products={order.products}
              existing={order.reviews}
              existingStore={order.storeReview}
            />
          </div>
        </>
      ) : (
        <p className="mt-4 text-muted-foreground">
          Ten link do opinii wygasł lub jest nieprawidłowy. Jeśli chcesz podzielić się opinią,
          napisz do nas na kontakt@wellbotany.pl.
        </p>
      )}
    </PageContainer>
  );
}
