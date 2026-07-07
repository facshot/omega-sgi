export default async function OwnerAdminPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <div>Panel del dueño de {slug} — Fase 4</div>;
}
