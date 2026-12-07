"use server";

import { getHomepageData } from "@/features/catalog/lib/homepage";
import { BestsellerPanel } from "./components/BestsellerPanel";

/** A bestseller tab's cards, rendered on the server when the tab is first
 * wanted. Public, cached data: the same shelf the homepage would have shown. */
export async function loadBestsellerTab(id: string) {
  const { tabs } = await getHomepageData();
  const tab = tabs.find((t) => t.id === id);
  return tab ? <BestsellerPanel products={tab.products} /> : null;
}
