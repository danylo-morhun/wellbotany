/** "Magnez ATA (60 kaps.)" — the name alone when the variant has no option */
export function variantLabel(name: string, option: string | null): string {
  return option ? `${name} (${option})` : name;
}
