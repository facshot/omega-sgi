import 'server-only';

import { cache } from 'react';

import { createServiceClient } from '@/lib/supabase/service';

export type MenuItem = {
  id: string;
  categoryId: string;
  name: string;
  description: string | null;
  price: number;
  imageUrl: string | null;
  isAvailable: boolean;
};

export type MenuCategory = {
  id: string;
  name: string;
  items: MenuItem[];
};

export const getMenuForRestaurant = cache(async (restaurantId: string): Promise<MenuCategory[]> => {
  const supabase = createServiceClient();

  const { data: categories } = await supabase
    .from('menu_categories')
    .select('id, name')
    .eq('restaurant_id', restaurantId)
    .eq('is_active', true)
    .order('sort_order');

  const { data: items } = await supabase
    .from('menu_items')
    .select('id, category_id, name, description, price, image_url, is_available')
    .eq('restaurant_id', restaurantId)
    .order('sort_order');

  if (!categories) return [];

  return categories.map((category) => ({
    id: category.id,
    name: category.name,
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
      })),
  }));
});
