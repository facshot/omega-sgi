import 'server-only';

import { createClient } from '@/lib/supabase/server';

export type AdminMenuItem = {
  id: string;
  categoryId: string;
  name: string;
  description: string | null;
  price: number;
  imageUrl: string | null;
  isAvailable: boolean;
  sortOrder: number;
};

export type AdminMenuCategory = {
  id: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
  items: AdminMenuItem[];
};

/**
 * Vista del owner sobre su propio menú: a diferencia de getMenuForRestaurant
 * (carta pública, service role, solo categorías/items activos), esta usa el
 * cliente autenticado (RLS real, ver decisiones.md fase 3) y trae TODO,
 * incluidas categorías inactivas e items agotados, porque el owner necesita
 * poder reactivarlos.
 */
export async function getMenuForOwner(restaurantId: string): Promise<AdminMenuCategory[]> {
  const supabase = await createClient();

  const { data: categories } = await supabase
    .from('menu_categories')
    .select('id, name, sort_order, is_active')
    .eq('restaurant_id', restaurantId)
    .order('sort_order');

  const { data: items } = await supabase
    .from('menu_items')
    .select('id, category_id, name, description, price, image_url, is_available, sort_order')
    .eq('restaurant_id', restaurantId)
    .order('sort_order');

  if (!categories) return [];

  return categories.map((category) => ({
    id: category.id,
    name: category.name,
    sortOrder: category.sort_order,
    isActive: category.is_active,
    items: (items ?? [])
      .filter((item) => item.category_id === category.id)
      .map((item) => ({
        id: item.id,
        categoryId: item.category_id,
        name: item.name,
        description: item.description,
        price: item.price,
        imageUrl: item.image_url,
        isAvailable: item.is_available,
        sortOrder: item.sort_order,
      })),
  }));
}
