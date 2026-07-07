export default async function TableEntryPage({
  params,
}: {
  params: Promise<{ slug: string; qr_token: string }>;
}) {
  const { slug, qr_token } = await params;
  return (
    <div>
      Entrada por QR de mesa ({slug}/{qr_token}) — Fase 2
    </div>
  );
}
