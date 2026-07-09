'use server';

import { revalidatePath } from 'next/cache';

import { createClient } from '@/lib/supabase/server';
import { categorySchema, menuItemSchema } from '@/lib/validations/menu';
import { uploadRestaurantImage } from '@/lib/actions/image-upload';

export type MenuActionState = { error: string } | null;

export async function createCategoryAction(
  slug: string,
  restaurantId: string,
  input: unknown,
): Promise<MenuActionState> {
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) return { error: 'Datos de categoría inválidos.' };

  const supabase = await createClient();
  const { error } = await supabase.from('menu_categories').insert({
    restaurant_id: restaurantId,
    name: parsed.data.name,
    sort_order: parsed.data.sortOrder,
  });

  if (error) return { error: 'No se pudo crear la categoría.' };
  revalidatePath(`/${slug}/admin/menu`);
  return null;
}

export async function updateCategoryAction(
  slug: string,
  categoryId: string,
  input: unknown,
): Promise<MenuActionState> {
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) return { error: 'Datos de categoría inválidos.' };

  const supabase = await createClient();
  const { error } = await supabase
    .from('menu_categories')
    .update({ name: parsed.data.name, sort_order: parsed.data.sortOrder })
    .eq('id', categoryId);

  if (error) return { error: 'No se pudo actualizar la categoría.' };
  revalidatePath(`/${slug}/admin/menu`);
  return null;
}

export async function toggleCategoryActiveAction(
  slug: string,
  categoryId: string,
  isActive: boolean,
): Promise<MenuActionState> {
  const supabase = await createClient();
  const { error } = await supabase
    .from('menu_categories')
    .update({ is_active: isActive })
    .eq('id', categoryId);

  if (error) return { error: 'No se pudo actualizar la categoría.' };
  revalidatePath(`/${slug}/admin/menu`);
  return null;
}

/** El delete de categoría cascadea sus items en DB; el cliente confirma antes de llamar esto. */
export async function deleteCategoryAction(slug: string, categoryId: string): Promise<MenuActionState> {
  const supabase = await createClient();
  const { error } = await supabase.from('menu_categories').delete().eq('id', categoryId);

  if (error) return { error: 'No se pudo eliminar la categoría.' };
  revalidatePath(`/${slug}/admin/menu`);
  return null;
}

export async function createMenuItemAction(
  slug: string,
  restaurantId: string,
  input: unknown,
): Promise<MenuActionState> {
  const parsed = menuItemSchema.safeParse(input);
  if (!parsed.success) return { error: 'Datos de producto inválidos.' };

  const supabase = await createClient();
  const { error } = await supabase.from('menu_items').insert({
    restaurant_id: restaurantId,
    category_id: parsed.data.categoryId,
    name: parsed.data.name,
    description: parsed.data.description ?? null,
    price: parsed.data.price,
    sort_order: parsed.data.sortOrder,
  });

  if (error) return { error: 'No se pudo crear el producto.' };
  revalidatePath(`/${slug}/admin/menu`);
  return null;
}

export async function updateMenuItemAction(
  slug: string,
  itemId: string,
  input: unknown,
): Promise<MenuActionState> {
  const parsed = menuItemSchema.safeParse(input);
  if (!parsed.success) return { error: 'Datos de producto inválidos.' };

  const supabase = await createClient();
  const { error } = await supabase
    .from('menu_items')
    .update({
      category_id: parsed.data.categoryId,
      name: parsed.data.name,
      description: parsed.data.description ?? null,
      price: parsed.data.price,
      sort_order: parsed.data.sortOrder,
    })
    .eq('id', itemId);

  if (error) return { error: 'No se pudo actualizar el producto.' };
  revalidatePath(`/${slug}/admin/menu`);
  return null;
}

export async function toggleItemAvailabilityAction(
  slug: string,
  itemId: string,
  isAvailable: boolean,
): Promise<MenuActionState> {
  const supabase = await createClient();
  const { error } = await supabase
    .from('menu_items')
    .update({ is_available: isAvailable })
    .eq('id', itemId);

  if (error) return { error: 'No se pudo actualizar la disponibilidad.' };
  revalidatePath(`/${slug}/admin/menu`);
  return null;
}

/** Seguro de borrar: order_items.menu_item_id es on delete set null, no rompe historial. */
export async function deleteMenuItemAction(slug: string, itemId: string): Promise<MenuActionState> {
  const supabase = await createClient();
  const { error } = await supabase.from('menu_items').delete().eq('id', itemId);

  if (error) return { error: 'No se pudo eliminar el producto.' };
  revalidatePath(`/${slug}/admin/menu`);
  return null;
}

export async function uploadMenuItemImageAction(
  slug: string,
  restaurantId: string,
  itemId: string,
  file: File,
): Promise<MenuActionState> {
  const supabase = await createClient();

  const result = await uploadRestaurantImage(supabase, restaurantId, 'menu', itemId, file, {
    width: 1200,
    height: 1200,
    fit: 'inside',
  });
  if ('error' in result) return result;

  const { error } = await supabase
    .from('menu_items')
    .update({ image_url: result.url })
    .eq('id', itemId);

  if (error) return { error: 'No se pudo guardar la imagen del producto.' };
  revalidatePath(`/${slug}/admin/menu`);
  revalidatePath(`/${slug}`);
  return null;
}
