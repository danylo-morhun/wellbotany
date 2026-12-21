/** Stock the shop may sell: 0 when the admin marked the variant «Niedostępny», whatever the real count. */
export function sellableStock(v: { stock: number; isUnavailable: boolean }): number {
  return v.isUnavailable ? 0 : v.stock;
}
