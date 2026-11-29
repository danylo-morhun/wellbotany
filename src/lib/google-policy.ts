// Products Google Merchant Center never shows, whatever the text says: its
// "unapproved supplements" policy bans melatonin in ads and free listings
// (https://support.google.com/merchants/answer/17234034). Keeping them out of
// the feed and the API push stops repeated policy violations piling up on the
// account; they are sold on the site as before.
const BANNED_INGREDIENTS = /melatonin/i;

export function isBannedByGoogle(productName: string): boolean {
  return BANNED_INGREDIENTS.test(productName);
}
