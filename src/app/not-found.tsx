import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="text-3xl font-semibold">OmegaSGI</h1>
      <p className="max-w-sm text-neutral-500">No encontramos lo que buscabas.</p>
      <Link href="/" className="rounded-full bg-neutral-900 px-6 py-3 text-white">
        Volver al inicio
      </Link>
    </main>
  );
}
