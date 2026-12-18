import type { Metadata } from 'next';

import { LoginForm } from './_components/login-form';

export const metadata: Metadata = {
  title: 'Acceso de staff',
  robots: { index: false, follow: false },
};

export default async function StaffLoginPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-neutral-50 px-6">
      <div className="w-full max-w-sm rounded-2xl border border-neutral-200 bg-white p-6">
        <h1 className="text-lg font-semibold text-neutral-900">Acceso de staff</h1>
        <p className="mt-1 text-sm text-neutral-500">Cocina y dueño del local.</p>
        <LoginForm slug={slug} />
      </div>
    </main>
  );
}
