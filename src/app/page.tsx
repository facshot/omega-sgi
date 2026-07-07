export default function LandingPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-3xl font-semibold">OmegaSGI</h1>
      <p className="max-w-md text-neutral-500">
        Pedidos por QR para restaurantes: tu cliente pide desde la mesa, vos lo ves llegar a la
        cocina al instante.
      </p>
      <a
        href="https://wa.me/"
        className="rounded-full bg-neutral-900 px-6 py-3 text-white"
        target="_blank"
        rel="noreferrer"
      >
        Hablemos por WhatsApp
      </a>
    </main>
  );
}
