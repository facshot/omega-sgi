'use client';

import { useState, useTransition } from 'react';

import { updateAccentColorAction, uploadBrandingImageAction } from '@/lib/actions/branding';

export function BrandingEditor({
  slug,
  restaurantId,
  initialLogoUrl,
  initialCoverUrl,
  initialAccentColor,
}: {
  slug: string;
  restaurantId: string;
  initialLogoUrl: string | null;
  initialCoverUrl: string | null;
  initialAccentColor: string;
}) {
  const [logoUrl] = useState(initialLogoUrl);
  const [coverUrl] = useState(initialCoverUrl);
  const [accentColor, setAccentColor] = useState(initialAccentColor);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleUpload(kind: 'logo' | 'cover', event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(null);
    startTransition(async () => {
      const result = await uploadBrandingImageAction(slug, restaurantId, kind, file);
      if (result?.error) {
        setError(result.error);
        return;
      }
      window.location.reload();
    });
  }

  function handleColorSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await updateAccentColorAction(slug, restaurantId, { accentColor });
      if (result?.error) setError(result.error);
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {error && <p className="text-sm text-red-600">{error}</p>}

      <section className="rounded-xl border border-neutral-200 bg-white p-4">
        <h2 className="text-sm font-semibold text-neutral-900">Logo</h2>
        <div className="mt-3 flex items-center gap-4">
          <div className="h-16 w-16 overflow-hidden rounded-lg bg-neutral-100">
            {logoUrl && (
              // eslint-disable-next-line @next/next/no-img-element -- foto de usuario en Storage
              <img src={logoUrl} alt="" className="h-full w-full object-contain" />
            )}
          </div>
          <label className="cursor-pointer rounded-lg border border-neutral-300 px-3 py-2 text-sm">
            Subir logo
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={isPending}
              onChange={(event) => handleUpload('logo', event)}
            />
          </label>
        </div>
      </section>

      <section className="rounded-xl border border-neutral-200 bg-white p-4">
        <h2 className="text-sm font-semibold text-neutral-900">Portada</h2>
        <div className="mt-3 flex flex-col gap-3">
          <div className="h-28 w-full overflow-hidden rounded-lg bg-neutral-100">
            {coverUrl && (
              // eslint-disable-next-line @next/next/no-img-element -- foto de usuario en Storage
              <img src={coverUrl} alt="" className="h-full w-full object-cover" />
            )}
          </div>
          <label className="w-fit cursor-pointer rounded-lg border border-neutral-300 px-3 py-2 text-sm">
            Subir portada
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={isPending}
              onChange={(event) => handleUpload('cover', event)}
            />
          </label>
        </div>
      </section>

      <section className="rounded-xl border border-neutral-200 bg-white p-4">
        <h2 className="text-sm font-semibold text-neutral-900">Color de acento</h2>
        <form onSubmit={handleColorSubmit} className="mt-3 flex items-center gap-3">
          <input
            type="color"
            value={accentColor}
            onChange={(event) => setAccentColor(event.target.value)}
            className="h-11 w-14 rounded-lg border border-neutral-300"
          />
          <input
            value={accentColor}
            onChange={(event) => setAccentColor(event.target.value)}
            className="h-11 w-32 rounded-lg border border-neutral-300 px-3 text-sm uppercase"
          />
          <button
            type="submit"
            disabled={isPending}
            className="h-11 rounded-lg bg-neutral-900 px-4 text-sm font-semibold text-white disabled:opacity-60"
          >
            Guardar
          </button>
        </form>
      </section>
    </div>
  );
}
