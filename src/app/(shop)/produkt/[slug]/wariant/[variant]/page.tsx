// The product page rendered with one variant selected. proxy.ts rewrites
// /produkt/<slug>?wariant=<id> (the link in the Merchant feed and JSON-LD)
// here, so the server HTML already shows that variant's price, and each
// variant is cached on its own. The canonical URL stays /produkt/<slug>.
export { default, generateMetadata } from "../../page";

export async function generateStaticParams() {
  return [];
}
