'use client';

import { useState, useTransition } from 'react';

import type { AdminMenuCategory, AdminMenuItem } from '@/lib/data/admin-menu';
import { formatPrice } from '@/lib/format';
import {
  createCategoryAction,
  createMenuItemAction,
  deleteCategoryAction,
  deleteMenuItemAction,
  toggleCategoryActiveAction,
  toggleItemAvailabilityAction,
  updateCategoryAction,
  updateMenuItemAction,
  uploadMenuItemImageAction,
} from '@/lib/actions/menu';

export function MenuEditor({
  slug,
  restaurantId,
  initialCategories,
}: {
  slug: string;
  restaurantId: string;
  initialCategories: AdminMenuCategory[];
}) {
  const [categories] = useState(initialCategories);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function refreshAfter(action: () => Promise<{ error: string } | null>) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (result?.error) setError(result.error);
      else window.location.reload();
    });
  }

  function handleCreateCategory(event: React.FormEvent) {
    event.preventDefault();
    if (!newCategoryName.trim()) return;
    refreshAfter(() =>
      createCategoryAction(slug, restaurantId, {
        name: newCategoryName,
        sortOrder: categories.length,
      }),
    );
    setNewCategoryName('');
  }

  return (
    <div className="flex flex-col gap-5">
      <form onSubmit={handleCreateCategory} className="flex gap-2">
        <input
          value={newCategoryName}
          onChange={(event) => setNewCategoryName(event.target.value)}
          placeholder="Nueva categoría (ej. Entradas)"
          className="h-11 flex-1 rounded-lg border border-neutral-300 px-3 text-base"
        />
        <button
          type="submit"
          disabled={isPending}
          className="h-11 rounded-lg bg-neutral-900 px-4 text-sm font-semibold text-white disabled:opacity-60"
        >
          Agregar
        </button>
      </form>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {categories.length === 0 && (
        <p className="text-sm text-neutral-500">Todavía no hay categorías. Creá la primera arriba.</p>
      )}

      {categories.map((category) => (
        <CategoryCard
          key={category.id}
          slug={slug}
          restaurantId={restaurantId}
          category={category}
          onMutate={refreshAfter}
        />
      ))}
    </div>
  );
}

function CategoryCard({
  slug,
  restaurantId,
  category,
  onMutate,
}: {
  slug: string;
  restaurantId: string;
  category: AdminMenuCategory;
  onMutate: (action: () => Promise<{ error: string } | null>) => void;
}) {
  const [showItemForm, setShowItemForm] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(category.name);

  function handleRename(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    onMutate(() => updateCategoryAction(slug, category.id, { name, sortOrder: category.sortOrder }));
    setRenaming(false);
  }

  return (
    <section className="rounded-xl border border-neutral-200 bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        {renaming ? (
          <form onSubmit={handleRename} className="flex flex-1 gap-2">
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoFocus
              className="h-9 flex-1 rounded-lg border border-neutral-300 px-2 text-sm"
            />
            <button type="submit" className="text-sm font-medium text-neutral-900 underline">
              Guardar
            </button>
          </form>
        ) : (
          <h2 className="text-base font-semibold text-neutral-900">
            {category.name}
            {!category.isActive && <span className="ml-2 text-xs text-neutral-400">(oculta)</span>}
          </h2>
        )}
        <div className="flex items-center gap-2 text-sm">
          {!renaming && (
            <button type="button" onClick={() => setRenaming(true)} className="text-neutral-500 underline">
              Renombrar
            </button>
          )}
          <button
            type="button"
            onClick={() => onMutate(() => toggleCategoryActiveAction(slug, category.id, !category.isActive))}
            className="text-neutral-500 underline"
          >
            {category.isActive ? 'Ocultar' : 'Mostrar'}
          </button>
          <button
            type="button"
            onClick={() => {
              const itemCount = category.items.length;
              const message =
                itemCount > 0
                  ? `Esto también borra los ${itemCount} productos de esta categoría. ¿Continuar?`
                  : '¿Eliminar esta categoría?';
              if (window.confirm(message)) {
                onMutate(() => deleteCategoryAction(slug, category.id));
              }
            }}
            className="text-red-600 underline"
          >
            Eliminar
          </button>
        </div>
      </div>

      <ul className="mt-3 flex flex-col gap-3">
        {category.items.map((item) => (
          <ItemRow
            key={item.id}
            slug={slug}
            restaurantId={restaurantId}
            item={item}
            onMutate={onMutate}
          />
        ))}
      </ul>

      {showItemForm ? (
        <ItemForm
          slug={slug}
          restaurantId={restaurantId}
          categoryId={category.id}
          sortOrder={category.items.length}
          onDone={() => setShowItemForm(false)}
          onMutate={onMutate}
        />
      ) : (
        <button
          type="button"
          onClick={() => setShowItemForm(true)}
          className="mt-3 text-sm font-medium text-neutral-700 underline"
        >
          + Agregar producto
        </button>
      )}
    </section>
  );
}

function ItemRow({
  slug,
  restaurantId,
  item,
  onMutate,
}: {
  slug: string;
  restaurantId: string;
  item: AdminMenuItem;
  onMutate: (action: () => Promise<{ error: string } | null>) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [isPending, startTransition] = useTransition();

  async function handlePhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    startTransition(async () => {
      await uploadMenuItemImageAction(slug, restaurantId, item.id, file);
      window.location.reload();
    });
  }

  if (editing) {
    return (
      <li>
        <ItemForm
          slug={slug}
          restaurantId={restaurantId}
          categoryId={item.categoryId}
          sortOrder={item.sortOrder}
          existing={item}
          onDone={() => setEditing(false)}
          onMutate={onMutate}
        />
      </li>
    );
  }

  return (
    <li className="flex items-center gap-3 border-b border-neutral-100 pb-3 last:border-0 last:pb-0">
      <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-neutral-100">
        {item.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- foto de usuario en Storage, no un asset local
          <img src={item.imageUrl} alt="" className="h-full w-full object-cover" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className={`truncate text-sm font-medium ${item.isAvailable ? 'text-neutral-900' : 'text-neutral-400'}`}>
          {item.name}
        </p>
        <p className="text-sm text-neutral-500">{formatPrice(item.price)}</p>
      </div>
      <label className="cursor-pointer text-xs text-neutral-500 underline">
        Foto
        <input type="file" accept="image/*" className="hidden" onChange={handlePhoto} disabled={isPending} />
      </label>
      <button
        type="button"
        onClick={() => onMutate(() => toggleItemAvailabilityAction(slug, item.id, !item.isAvailable))}
        className="text-xs text-neutral-500 underline"
      >
        {item.isAvailable ? 'Agotado' : 'Disponible'}
      </button>
      <button type="button" onClick={() => setEditing(true)} className="text-xs text-neutral-500 underline">
        Editar
      </button>
      <button
        type="button"
        onClick={() => {
          if (window.confirm(`¿Eliminar "${item.name}"?`)) {
            onMutate(() => deleteMenuItemAction(slug, item.id));
          }
        }}
        className="text-xs text-red-600 underline"
      >
        Borrar
      </button>
    </li>
  );
}

function ItemForm({
  slug,
  restaurantId,
  categoryId,
  sortOrder,
  existing,
  onDone,
  onMutate,
}: {
  slug: string;
  restaurantId: string;
  categoryId: string;
  sortOrder: number;
  existing?: AdminMenuItem;
  onDone: () => void;
  onMutate: (action: () => Promise<{ error: string } | null>) => void;
}) {
  const [name, setName] = useState(existing?.name ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [price, setPrice] = useState(existing ? String(existing.price / 100) : '');

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const priceCents = Math.round(Number(price) * 100);
    const input = { categoryId, name, description: description || undefined, price: priceCents, sortOrder };

    onMutate(() =>
      existing
        ? updateMenuItemAction(slug, existing.id, input)
        : createMenuItemAction(slug, restaurantId, input),
    );
    onDone();
  }

  return (
    <form onSubmit={handleSubmit} className="mt-3 flex flex-col gap-2 rounded-lg bg-neutral-50 p-3">
      <input
        value={name}
        onChange={(event) => setName(event.target.value)}
        placeholder="Nombre"
        required
        className="h-10 rounded-lg border border-neutral-300 px-3 text-sm"
      />
      <input
        value={description}
        onChange={(event) => setDescription(event.target.value)}
        placeholder="Descripción (opcional)"
        className="h-10 rounded-lg border border-neutral-300 px-3 text-sm"
      />
      <input
        value={price}
        onChange={(event) => setPrice(event.target.value)}
        placeholder="Precio en pesos, ej. 4500"
        type="number"
        min="0"
        step="1"
        required
        className="h-10 rounded-lg border border-neutral-300 px-3 text-sm"
      />
      <div className="flex gap-2">
        <button type="submit" className="h-10 rounded-lg bg-neutral-900 px-4 text-sm font-semibold text-white">
          Guardar
        </button>
        <button type="button" onClick={onDone} className="h-10 rounded-lg border border-neutral-300 px-4 text-sm">
          Cancelar
        </button>
      </div>
    </form>
  );
}
