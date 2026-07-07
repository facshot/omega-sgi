export default async function MenuPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <div>Carta de {slug} — Fase 2</div>;
}
