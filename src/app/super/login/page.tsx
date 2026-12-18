import type { Metadata } from 'next';

import { SuperAdminLoginForm } from './_components/login-form';

export const metadata: Metadata = {
  title: 'Super admin · OmegaSGI',
  robots: { index: false, follow: false },
};

export default function SuperAdminLoginPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#0B0B0F] px-6">
      <div className="w-full max-w-sm rounded-2xl border border-neutral-800 bg-neutral-900/60 p-6">
        <p className="text-2xl font-bold text-violet-400">Ω</p>
        <h1 className="mt-2 text-lg font-semibold text-neutral-100">OmegaSGI · super admin</h1>
        <p className="mt-1 text-sm text-neutral-500">Acceso exclusivo del equipo de OmegaSGI.</p>
        <SuperAdminLoginForm />
      </div>
    </main>
  );
}
