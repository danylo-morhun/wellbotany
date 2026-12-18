// Margin on a variant, net of VAT — prices are gross, `costPricePln` is net
// purchase cost (all grosz). Shown only in the admin.

export function netPricePln(grossPln: number, vatRate: number): number {
  return Math.round(grossPln / (1 + vatRate / 100));
}

export type Margin = {
  /** Net price minus cost, grosz */
  marginPln: number;
  /** Margin as % of the net price, rounded */
  percent: number;
  /**
   * Lowest ROAS (gross conversion value ÷ ad cost) at which an ad-driven sale
   * still breaks even; null when the variant loses money before any ads
   */
  breakEvenRoas: number | null;
};

export function variantMargin(grossPln: number, costPln: number, vatRate: number): Margin | null {
  if (grossPln <= 0 || costPln <= 0) return null;
  const net = netPricePln(grossPln, vatRate);
  const marginPln = net - costPln;
  return {
    marginPln,
    percent: Math.round((marginPln / net) * 100),
    breakEvenRoas: marginPln > 0 ? Math.round((grossPln / marginPln) * 10) / 10 : null,
  };
}

/**
 * Price raised to the nearest "marketing" ending (gross grosz): X.99 from 10 zł
 * up (49.10 → 49.99, never into the next złoty), .49 / .99 below 10 zł
 * (2.19 → 2.49, 0.89 → 0.99). Never lowers a price. Owner 2026-12-18: used for
 * Bio Planet items (margin-floor prices); producer prices stay exact.
 */
export function charmPrice(grossPln: number): number {
  if (grossPln <= 0) return grossPln;
  if (grossPln < 1000) return Math.ceil((grossPln + 1) / 50) * 50 - 1;
  return Math.floor(grossPln / 100) * 100 + 99;
}
