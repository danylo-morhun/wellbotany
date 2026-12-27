"use client";

import { useRouter } from "next/navigation";
import { useAction } from "next-safe-action/hooks";
import { useCallback, useEffect, useRef, useState } from "react";
import { readFbc } from "@/components/MetaClickId";
import { readVisitSource } from "@/components/VisitSource";
import { saleSubtotalPln } from "@/features/cart/lib/pricing";
import { clearSavedCoupon, readSavedCoupon } from "@/features/cart/lib/saved-coupon";
import type { CartItem } from "@/features/cart/lib/session";
import { cartDiscount, type TierPromo } from "@/features/promotions/lib/tiered";
import { trackItems } from "@/lib/analytics";
import { hasMarketingConsent } from "@/lib/consent";
import { formatPrice } from "@/lib/format";
import type { PickupLocationKey } from "@/lib/pickup-locations";
import { toast } from "@/lib/toast";
import { placeOrder, verifyCoupon } from "../actions";
import { clearDraft, readDraft, saveDraft } from "../lib/draft";
import { defaultPaymentMethod, isOfflinePayment, isPaymentMethodAvailable } from "../lib/payment";
import {
  cheapestPaidRate,
  orderTotals,
  requiresAddress,
  type ShippingMethodKey,
  type ShippingRate,
} from "../lib/shipping";
import { OrderSummarySidebar } from "./OrderSummarySidebar";
import { StepContact } from "./StepContact";
import { StepPayment } from "./StepPayment";
import { StepShipping } from "./StepShipping";

export type CheckoutFormData = {
  email: string;
  phone: string;
  firstName: string;
  lastName: string;
  street: string;
  apartment: string;
  city: string;
  postalCode: string;
  shippingMethod: ShippingMethodKey;
  inpostMachineId: string;
  inpostMachineName: string;
  pickupLocation: PickupLocationKey | "";
  wantsFaktura: boolean;
  billCompany: string;
  billNip: string;
  billStreet: string;
  billCity: string;
  billPostalCode: string;
  paymentMethod:
    | "BLIK"
    | "PRZELEWY24"
    | "APPLE_PAY"
    | "GOOGLE_PAY"
    | "BANK_TRANSFER"
    | "CASH_ON_DELIVERY";
  couponCode: string;
  acceptedTerms: boolean;
};

const INITIAL_DATA: CheckoutFormData = {
  email: "",
  phone: "",
  firstName: "",
  lastName: "",
  street: "",
  apartment: "",
  city: "",
  postalCode: "",
  shippingMethod: "INPOST_PACZKOMAT",
  inpostMachineId: "",
  inpostMachineName: "",
  pickupLocation: "",
  wantsFaktura: false,
  billCompany: "",
  billNip: "",
  billStreet: "",
  billCity: "",
  billPostalCode: "",
  paymentMethod: "BANK_TRANSFER",
  couponCode: "",
  acceptedTerms: false,
};

/** First message from a next-safe-action validation error tree (root or any field). */
function firstValidationMessage(errors: unknown): string | undefined {
  if (!errors || typeof errors !== "object") return undefined;
  const { _errors, ...fields } = errors as { _errors?: unknown };
  if (Array.isArray(_errors) && typeof _errors[0] === "string") return _errors[0];
  for (const value of Object.values(fields)) {
    const message = firstValidationMessage(value);
    if (message) return message;
  }
  return undefined;
}

const STEP_LABELS = ["Kontakt", "Dostawa", "Płatność"];

export type CouponResult = { valid: boolean; discountPln: number; message: string | null };

type InitialContact = Pick<
  CheckoutFormData,
  "email" | "firstName" | "lastName" | "phone" | "street" | "apartment" | "city" | "postalCode"
>;

type Props = {
  cartId: string;
  items: CartItem[];
  subtotal: number;
  freeShippingThresholdPln: number | null;
  /** Live cart promotion, if any */
  promo: TierPromo | null;
  /** Enabled methods, cheapest first */
  shippingRates: ShippingRate[];
  onlinePaymentsEnabled: boolean;
  initialContact?: InitialContact;
};

export function CheckoutForm({
  cartId,
  items,
  subtotal,
  freeShippingThresholdPln,
  promo,
  shippingRates,
  onlinePaymentsEnabled,
  initialContact,
}: Props) {
  const router = useRouter();

  // biome-ignore lint/correctness/useExhaustiveDependencies: once per checkout visit
  useEffect(() => {
    trackItems(
      "begin_checkout",
      items.map((item) => ({
        itemId: item.variant.product.id,
        itemName: item.variant.product.namePl,
        itemVariant: item.variant.optionValue,
        pricePln: item.unitPriceOverridePln ?? item.variant.pricePln,
        quantity: item.quantity,
      })),
    );
  }, []);
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState<CheckoutFormData>({
    ...INITIAL_DATA,
    shippingMethod: shippingRates[0]?.method ?? INITIAL_DATA.shippingMethod,
    paymentMethod: defaultPaymentMethod(onlinePaymentsEnabled),
    ...initialContact,
  });
  const [error, setError] = useState<string | null>(null);
  // Bumped when a draft is restored, so StepContact remounts with the restored values
  const [draftKey, setDraftKey] = useState(0);
  const [hydrated, setHydrated] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const stepChangedByUser = useRef(false);
  const saleSubtotal = saleSubtotalPln(items);

  // Verified here, not in the payment step, so the summary on every step
  // already reflects the code — it can move the order below the free-delivery threshold
  const [couponResult, setCouponResult] = useState<CouponResult | null>(null);
  const [verifyingCoupon, setVerifyingCoupon] = useState(false);
  const { execute: executeVerify } = useAction(verifyCoupon, {
    onSuccess: ({ data: result, input }) => {
      if (result && !result.valid && input.code === readSavedCoupon()) clearSavedCoupon();
      setCouponResult(result ?? null);
      setVerifyingCoupon(false);
    },
    onError: () => setVerifyingCoupon(false),
  });
  const verifyCouponCode = useCallback(
    (code: string) => {
      if (!code.trim()) return;
      setVerifyingCoupon(true);
      executeVerify({ code, subtotal, saleSubtotal });
    },
    [executeVerify, subtotal, saleSubtotal],
  );

  // sessionStorage exists only in the browser, so the draft is restored after mount
  // biome-ignore lint/correctness/useExhaustiveDependencies: once on mount
  useEffect(() => {
    const draft = readDraft(cartId, INITIAL_DATA);
    if (draft) {
      const { shippingMethod, paymentMethod } = draft.data;
      let restoredStep = draft.step;
      // Methods may have been switched off since the draft was saved
      if (shippingMethod && !shippingRates.some((r) => r.method === shippingMethod)) {
        delete draft.data.shippingMethod;
        delete draft.data.inpostMachineId;
        delete draft.data.inpostMachineName;
        // The address or point belonged to that method — let the shopper choose again
        restoredStep = Math.min(restoredStep, 2);
      }
      if (paymentMethod && !isPaymentMethodAvailable(paymentMethod, onlinePaymentsEnabled)) {
        delete draft.data.paymentMethod;
      }
      setFormData((prev) => ({ ...prev, ...draft.data }));
      setStep(restoredStep);
      setDraftKey((k) => k + 1);
    }
    // Carries over the code verified in the cart or brought in by the welcome e-mail
    const code = draft?.data.couponCode?.trim() || readSavedCoupon();
    if (code) {
      setFormData((prev) => ({ ...prev, couponCode: code }));
      verifyCouponCode(code);
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) saveDraft(cartId, step, formData);
  }, [hydrated, cartId, step, formData]);

  // Focus follows the step the shopper moved to (not the first render or a restore)
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs after each step change
  useEffect(() => {
    if (!stepChangedByUser.current) return;
    stepChangedByUser.current = false;
    headingRef.current?.focus();
  }, [step]);

  function goToStep(n: number) {
    stepChangedByUser.current = true;
    setStep(n);
  }

  const { execute, isPending, hasNavigated } = useAction(placeOrder, {
    onSuccess: ({ data }) => {
      clearSavedCoupon();
      clearDraft();
      if (data?.orderNumber) router.push(`/zamowienie/potwierdzenie/${data.orderNumber}`);
    },
    // Online payment: the action itself redirects to Przelewy24
    onNavigation: () => {
      clearSavedCoupon();
      clearDraft();
    },
    onError: ({ error: actionError }) => {
      const msgStr =
        actionError.serverError ??
        firstValidationMessage(actionError.validationErrors) ??
        "Wystąpił błąd. Spróbuj ponownie.";
      setError(msgStr);
      toast.error("Błąd zamówienia", { description: msgStr });
    },
  });

  // The router leaves for P24 before hasNavigated renders, so the cover shows from the click
  const pending = isPending || hasNavigated;

  const update = useCallback((updates: Partial<CheckoutFormData>) => {
    setFormData((prev) => ({ ...prev, ...updates }));
  }, []);

  const discount = cartDiscount(
    promo,
    subtotal,
    saleSubtotal,
    couponResult?.valid ? couponResult.discountPln : 0,
  );
  const selectedRate = shippingRates.find((r) => r.method === formData.shippingMethod);
  const totals = orderTotals(
    subtotal,
    discount.discountPln,
    selectedRate?.pricePln ?? 0,
    freeShippingThresholdPln,
  );

  function handlePlaceOrder() {
    setError(null);
    const hasAddress = requiresAddress(formData.shippingMethod);
    execute({
      cartId,
      email: formData.email,
      phone: formData.phone,
      firstName: formData.firstName,
      lastName: formData.lastName,
      street: hasAddress ? formData.street : undefined,
      apartment: hasAddress ? formData.apartment || undefined : undefined,
      city: hasAddress ? formData.city : undefined,
      postalCode: hasAddress ? formData.postalCode : undefined,
      shippingMethod: formData.shippingMethod,
      inpostMachineId: formData.inpostMachineId || undefined,
      inpostMachineName: formData.inpostMachineName || undefined,
      pickupLocation: formData.pickupLocation || undefined,
      wantsFaktura: formData.wantsFaktura,
      billCompany: formData.billCompany || undefined,
      billNip: formData.billNip || undefined,
      billStreet: formData.billStreet || undefined,
      billCity: formData.billCity || undefined,
      billPostalCode: formData.billPostalCode || undefined,
      paymentMethod: formData.paymentMethod,
      couponCode: formData.couponCode || undefined,
      acceptedTerms: formData.acceptedTerms,
      // Cookie banner choice: the server sends the Meta purchase event only with it
      ...(hasMarketingConsent() && { marketingConsent: true, fbc: readFbc() }),
      // Only with analytics consent (readVisitSource checks it)
      visitSource: readVisitSource(),
    });
  }

  return (
    <div className="relative">
      {/* Step indicator */}
      <nav aria-label="Etapy zamówienia" className="mb-8">
        <ol className="flex items-center justify-center gap-2 lg:justify-start">
          {STEP_LABELS.map((label, i) => {
            const n = i + 1;
            const active = step === n;
            const done = step > n;
            return (
              <li
                key={label}
                aria-current={active ? "step" : undefined}
                className="flex items-center gap-2"
              >
                <span
                  aria-hidden
                  className={`flex size-7 items-center justify-center rounded-full text-xs font-semibold ${
                    active
                      ? "bg-primary text-primary-foreground"
                      : done
                        ? "border border-primary bg-background text-primary"
                        : "bg-muted text-muted-foreground"
                  }`}
                >
                  {n}
                </span>
                <span className="sr-only">
                  Krok {n}: {label}
                  {done && " (ukończony)"}
                </span>
                {/* Mobile has no room for three labels — it shows only the active one */}
                <span
                  aria-hidden
                  className={`text-sm ${active ? "font-semibold" : "hidden text-muted-foreground sm:inline"}`}
                >
                  {label}
                </span>
                {i < STEP_LABELS.length - 1 && (
                  <span aria-hidden className="mx-1 h-px w-4 bg-border sm:w-8" />
                )}
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Phones: the summary comes after the form, so the amount is named up front (audit option C) */}
      {(step === 1 || step === 2) && (
        <a
          href="#podsumowanie"
          className="mb-6 flex min-h-11 items-center justify-between rounded-2xl bg-secondary px-4 text-sm lg:hidden"
        >
          <span>Produkty w koszyku</span>
          <span className="font-semibold">{formatPrice(totals.productsPln)}</span>
        </a>
      )}
      {(step === 1 || step === 2) && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
          {step === 1 && (
            <StepContact
              key={draftKey}
              headingRef={headingRef}
              data={formData}
              onChange={update}
              onNext={() => goToStep(2)}
            />
          )}
          {step === 2 && (
            <StepShipping
              headingRef={headingRef}
              data={formData}
              productsPln={totals.productsPln}
              freeShippingThresholdPln={freeShippingThresholdPln}
              shippingRates={shippingRates}
              fallbackPaymentMethod={defaultPaymentMethod(onlinePaymentsEnabled)}
              onChange={update}
              onBack={() => goToStep(1)}
              onNext={() => goToStep(3)}
            />
          )}
          <OrderSummarySidebar
            items={items}
            subtotal={subtotal}
            discount={discount}
            promoName={promo?.name}
            couponCode={formData.couponCode}
            freeShippingThresholdPln={freeShippingThresholdPln}
            cheapestShippingPln={cheapestPaidRate(shippingRates)}
            // Step 1 hasn't asked for a method yet, so it shows the estimate
            shipping={
              step === 2 && selectedRate
                ? { method: selectedRate.method, pricePln: totals.shippingPln }
                : null
            }
            totals={totals}
          />
        </div>
      )}
      {/* Same column as steps 1–2, so the form does not jump wider on the last step */}
      {step === 3 && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
          <StepPayment
            headingRef={headingRef}
            data={formData}
            onChange={update}
            onBack={() => goToStep(2)}
            onSubmit={handlePlaceOrder}
            items={items}
            subtotal={subtotal}
            discount={discount}
            promoName={promo?.name}
            totals={totals}
            couponResult={couponResult}
            verifyingCoupon={verifyingCoupon}
            onVerifyCoupon={verifyCouponCode}
            onCouponEdit={() => setCouponResult(null)}
            onlinePaymentsEnabled={onlinePaymentsEnabled}
            pending={pending}
            error={error}
          />
        </div>
      )}

      {pending && !isOfflinePayment(formData.paymentMethod) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-4">
            <div className="size-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
            <p className="text-sm font-medium">Przekierowuję do płatności…</p>
          </div>
        </div>
      )}
    </div>
  );
}
