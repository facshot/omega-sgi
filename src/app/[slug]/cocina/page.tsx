export default async function KdsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <div>KDS de {slug} — Fase 3</div>;
}
