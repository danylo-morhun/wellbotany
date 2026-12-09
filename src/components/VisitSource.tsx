"use client";

import { useEffect } from "react";
import { type VisitSource as Source, sourceFromPage } from "@/features/analytics/lib/visit-source";
import { CONSENT_CHANGE_EVENT, hasVisitSourceConsent } from "@/lib/consent";

const STORAGE_KEY = "wb_visit_source";

// Read at load, kept in memory only: before analytics consent nothing may be
// stored (PKE art. 399, EDPB Guidelines 2/2023 — sessionStorage included), and
// the visitor usually answers the banner after the first navigation.
const landing =
  typeof window === "undefined" ? null : sourceFromPage(window.location.href, document.referrer);

function read(): Source | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Source) : null;
  } catch {
    return null;
  }
}

/**
 * Remembers where this visit came from (referrer, utm, landing page) for the
 * tab's session, only with analytics consent. Checkout sends it with the order.
 */
export function VisitSource() {
  useEffect(() => {
    const apply = () => {
      try {
        if (!hasVisitSourceConsent()) {
          sessionStorage.removeItem(STORAGE_KEY);
          return;
        }
        // First source of the session wins: a later page load (e.g. back from P24) keeps it
        if (landing && !read()) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(landing));
      } catch {
        // Storage blocked — the order just has no source
      }
    };
    apply();
    window.addEventListener(CONSENT_CHANGE_EVENT, apply);
    return () => window.removeEventListener(CONSENT_CHANGE_EVENT, apply);
  }, []);
  return null;
}

/** The stored source for checkout; undefined without consent or when nothing was captured. */
export function readVisitSource(): Source | undefined {
  if (!hasVisitSourceConsent()) return undefined;
  return read() ?? landing ?? undefined;
}
