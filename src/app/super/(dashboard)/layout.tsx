import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { getSuperAdminAccess } from '@/lib/data/staff';
import { superAdminLogoutAction } from '@/lib/actions/super-auth';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

/**
 * Gate de /super/*, mismo patrón que admin/layout.tsx de fase 4 pero sin
 * slug: getSuperAdminAccess no depende de ningún restaurant_id.
 */
export default async function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const access = await getSuperAdminAccess();

  if (access.state === 'unauthenticated') {
    redirect('/super/login');
  }

  if (access.state === 'forbidden') {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#0B0B0F] px-6 text-center">
        <h1 className="text-xl font-semibold text-neutral-100">Sin acceso</h1>
        <p className="max-w-sm text-neutral-500">Este usuario no es super_admin.</p>
        <Link href="/super/login" className="text-sm text-violet-400 underline">
          Volver a intentar con otra cuenta
        </Link>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B0B0F]">
      <header className="border-b border-neutral-800 bg-neutral-900/40">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
          <Link href="/super" className="flex items-center gap-2">
            <span className="text-xl font-bold text-violet-400">Ω</span>
            <span className="font-semibold text-neutral-100">super admin</span>
          </Link>
          <div className="flex items-center gap-3 text-sm text-neutral-500">
            <span className="hidden sm:inline">{access.admin.displayName}</span>
            <form action={superAdminLogoutAction}>
              <button
                type="submit"
                className="rounded-lg border border-neutral-700 px-3 py-1.5 text-neutral-300 hover:bg-neutral-800"
              >
                Salir
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-6">{children}</main>
    </div>
  );
}
