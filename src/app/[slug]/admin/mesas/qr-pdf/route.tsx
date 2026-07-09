import { NextRequest, NextResponse } from 'next/server';
import { Document, Image, Page, StyleSheet, Text, View, renderToBuffer } from '@react-pdf/renderer';
import QRCode from 'qrcode';

import { getRestaurantBySlug } from '@/lib/data/restaurant';
import { getOwnerAccess } from '@/lib/data/staff';
import { getTablesForOwner } from '@/lib/data/tables';

const styles = StyleSheet.create({
  page: { padding: 24, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'flex-start' },
  card: {
    width: '47%',
    margin: '1.5%',
    padding: 16,
    borderWidth: 1,
    borderColor: '#D0D0D0',
    borderStyle: 'solid',
    alignItems: 'center',
  },
  logo: { width: 48, height: 48, marginBottom: 8, objectFit: 'contain' },
  restaurantName: { fontSize: 12, marginBottom: 4, textAlign: 'center' },
  tableNumber: { fontSize: 22, fontWeight: 700, marginBottom: 8, textAlign: 'center' },
  qr: { width: 160, height: 160 },
  hint: { fontSize: 9, marginTop: 8, textAlign: 'center', color: '#666666' },
});

/**
 * Route Handler (no Server Action: tiene que devolver un binario). No hereda
 * el layout de /admin (mismo caso que m/[qr_token]/route.ts en fase 2), así
 * que repite su propio chequeo de acceso de owner.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const restaurant = await getRestaurantBySlug(slug);
  if (!restaurant) return NextResponse.json({ error: 'Local no encontrado' }, { status: 404 });

  const access = await getOwnerAccess(restaurant.id);
  if (access.state !== 'ok') {
    return NextResponse.json({ error: 'Sin acceso' }, { status: 403 });
  }

  const tables = (await getTablesForOwner(restaurant.id)).filter((table) => table.isActive);
  if (tables.length === 0) {
    return NextResponse.json({ error: 'No hay mesas activas para imprimir' }, { status: 400 });
  }

  const origin = request.nextUrl.origin;
  const qrDataUrls = await Promise.all(
    tables.map((table) =>
      QRCode.toDataURL(`${origin}/${slug}/m/${table.qrToken}`, { margin: 1, width: 400 }),
    ),
  );

  const pdf = (
    <Document>
      <Page size="A4" style={styles.page}>
        {tables.map((table, index) => (
          <View key={table.id} style={styles.card}>
            {restaurant.logoUrl && (
              // eslint-disable-next-line jsx-a11y/alt-text -- Image de @react-pdf/renderer, no un <img> de HTML
              <Image src={restaurant.logoUrl} style={styles.logo} />
            )}
            <Text style={[styles.restaurantName, { color: restaurant.accentColor }]}>
              {restaurant.name}
            </Text>
            <Text style={styles.tableNumber}>Mesa {table.number}</Text>
            {/* eslint-disable-next-line jsx-a11y/alt-text -- Image de @react-pdf/renderer, no un <img> de HTML */}
            <Image src={qrDataUrls[index]} style={styles.qr} />
            <Text style={styles.hint}>Escaneá para ver la carta y pedir</Text>
          </View>
        ))}
      </Page>
    </Document>
  );

  const buffer = await renderToBuffer(pdf);
  const body = new Uint8Array(buffer);

  return new NextResponse(body, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="mesas-${slug}.pdf"`,
    },
  });
}
