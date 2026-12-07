"use client";

import { Gift, X } from "lucide-react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { captureCouponFromUrl } from "@/features/cart/lib/saved-coupon";
import { CONSENT_CHANGE_EVENT, needsConsentPrompt } from "@/lib/consent";
import { cn } from "@/lib/utils";
import { WELCOME_DISCOUNT_PERCENT } from "../lib/constants";
import {
  hideTeaser,
  markDismissed,
  markPromptedThisSession,
  promptAllowed,
  recordVisit,
  SUBSCRIBED_EVENT,
  teaserAllowed,
} from "../lib/prompt-state";

// Never on arrival: opens on the 2nd page view of the session (after a short
// pause so the page paints first), or once the visitor has spent ENGAGED_MS on
// one page and scrolled into it — whichever comes first. At most once per
// session, never while the cookie banner is up or on cart/checkout/account
// pages. Closed, it shrinks to a corner teaser and comes back after a growing
// pause (see prompt-state); after subscribing, never again.
const ENGAGED_MS = 30_000;
const SECOND_VIEW_DELAY_MS = 3_000;
// "Scrolled into it": half a screen down
const ENGAGED_SCROLL_SCREENS = 0.5;
const AFTER_CONSENT_MS = 4_000;
const HIDDEN_PATHS = ["/koszyk", "/zamowienie", "/konto", "/logowanie", "/rejestracja"];

function hiddenOn(pathname: string): boolean {
  return HIDDEN_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

// Listing pages put the filter sidebar on the left; the teaser moves right there on desktop
function hasLeftSidebar(pathname: string): boolean {
  return (
    pathname === "/katalog" || pathname.startsWith("/kategoria/") || pathname.startsWith("/marki/")
  );
}

function teaserHiddenOn(pathname: string): boolean {
  // The product page's sticky add-to-cart bar owns the bottom of a phone screen
  return (
    hiddenOn(pathname) ||
    (pathname.startsWith("/produkt/") && window.matchMedia("(max-width: 767px)").matches)
  );
}

// The dialog loads when it first opens, not with every page
const NewsletterDialog = dynamic(
  () => import("./NewsletterDialog").then((m) => m.NewsletterDialog),
  { ssr: false },
);

export function NewsletterPrompt() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  // Opened from the teaser: closing it again isn't another dismissal
  const [manual, setManual] = useState(false);
  const [teaser, setTeaser] = useState(false);
  const [done, setDone] = useState(false);
  // Set on first open; the dialog stays mounted after that so it can animate out
  const [used, setUsed] = useState(false);
  useEffect(() => {
    if (open) setUsed(true);
  }, [open]);
  const triggered = useRef(false);

  // Read once: the param is stripped from the URL, and effects may run twice in dev
  const forcedOpen = useRef<boolean | null>(null);
  useEffect(() => {
    captureCouponFromUrl();
    // ?newsletter opens the prompt right away — for links and for testing
    if (forcedOpen.current === null) {
      const url = new URL(window.location.href);
      forcedOpen.current = url.searchParams.has("newsletter");
      url.searchParams.delete("newsletter");
      window.history.replaceState(window.history.state, "", url);
    }
    if (!forcedOpen.current) return;
    triggered.current = true;
    const openNow = () => {
      setManual(true);
      setOpen(true);
    };
    if (!needsConsentPrompt()) openNow();
    else window.addEventListener(CONSENT_CHANGE_EVENT, openNow, { once: true });
    return () => window.removeEventListener(CONSENT_CHANGE_EVENT, openNow);
  }, []);

  useEffect(() => {
    const hide = () => setTeaser(false);
    window.addEventListener(SUBSCRIBED_EVENT, hide);
    return () => window.removeEventListener(SUBSCRIBED_EVENT, hide);
  }, []);

  useEffect(() => {
    const visit = recordVisit(pathname);
    // Never next to an unanswered cookie banner (consent can be withdrawn later)
    setTeaser(!needsConsentPrompt() && teaserAllowed());
    if (triggered.current || !promptAllowed() || hiddenOn(pathname)) return;

    let consentWait: (() => void) | null = null;
    const show = () => {
      // Re-checked: the visitor may have subscribed on this page meanwhile
      if (triggered.current || !promptAllowed() || hiddenOn(window.location.pathname)) return;
      if (needsConsentPrompt()) {
        // Let the cookie banner go first, then give the page a moment
        if (consentWait) return;
        consentWait = () => window.setTimeout(show, AFTER_CONSENT_MS);
        window.addEventListener(CONSENT_CHANGE_EVENT, consentWait, { once: true });
        return;
      }
      triggered.current = true;
      markPromptedThisSession();
      setManual(false);
      setOpen(true);
    };

    const secondView = visit.views >= 2 ? window.setTimeout(show, SECOND_VIEW_DELAY_MS) : undefined;

    // First page: needs both time on the page and some scrolling
    let engagedTime = false;
    let scrolled = false;
    const maybeShow = () => {
      if (engagedTime && scrolled) show();
    };
    const engaged = window.setTimeout(() => {
      engagedTime = true;
      maybeShow();
    }, ENGAGED_MS);
    const onScroll = () => {
      if (window.scrollY < window.innerHeight * ENGAGED_SCROLL_SCREENS) return;
      scrolled = true;
      window.removeEventListener("scroll", onScroll);
      maybeShow();
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      window.clearTimeout(secondView);
      window.clearTimeout(engaged);
      window.removeEventListener("scroll", onScroll);
      if (consentWait) window.removeEventListener(CONSENT_CHANGE_EVENT, consentWait);
    };
  }, [pathname]);

  const close = () => {
    if (!done && !manual) markDismissed();
    setOpen(false);
    setTeaser(!done && teaserAllowed());
  };

  const openFromTeaser = () => {
    setManual(true);
    setOpen(true);
  };

  const showTeaser = teaser && !open && !teaserHiddenOn(pathname);

  return (
    <>
      {showTeaser && (
        <div
          className={cn(
            "fixed bottom-3 left-3 z-40 flex items-center rounded-full bg-primary text-primary-foreground shadow-float animate-in fade-in slide-in-from-bottom-2 spring motion-reduce:animate-none sm:bottom-6 sm:left-6 print:hidden",
            hasLeftSidebar(pathname) && "lg:left-auto lg:right-6",
          )}
        >
          <button
            type="button"
            onClick={openFromTeaser}
            className="flex items-center gap-2 rounded-full py-2.5 pl-4 pr-2 text-sm font-semibold"
          >
            <Gift className="size-4" aria-hidden="true" />-{WELCOME_DISCOUNT_PERCENT}% za zapis
          </button>
          <button
            type="button"
            onClick={() => {
              hideTeaser();
              setTeaser(false);
            }}
            aria-label="Ukryj ofertę rabatu"
            className="mr-1.5 rounded-full p-1.5 opacity-80 transition-opacity hover:bg-primary-foreground/15 hover:opacity-100"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {used && (
        <NewsletterDialog
          open={open && !hiddenOn(pathname)}
          done={done}
          onClose={close}
          onSubscribed={() => setDone(true)}
        />
      )}
    </>
  );
}
