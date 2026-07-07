const numberFormatter = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 });

/** price is stored in cents (centavos) — see supabase/migrations menu_items.price. */
export function formatPrice(cents: number): string {
  return `$${numberFormatter.format(cents / 100)}`;
}
