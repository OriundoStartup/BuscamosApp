import type { Metadata, Viewport } from 'next';
import './globals.css';
import EmergencyBanner from '@/components/EmergencyBanner';
import Header from '@/components/Header';
import Footer from '@/components/Footer';

export const metadata: Metadata = {
  title: 'Red de Búsqueda Ciudadana – Adultos Mayores (Chile)',
  description:
    'Alerta y reporte comunitario rápido de adultos mayores extraviados o desorientados en Chile. Complementario a Carabineros (133) y PDI (134).',
  applicationName: 'Red de Búsqueda Ciudadana',
  authors: [{ name: '[NOMBRE RESPONSABLE]' }],
  keywords: ['adultos mayores', 'extravío', 'desaparecidos chile', 'carabineros 133', 'pdi 134', 'búsqueda ciudadana'],
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
  openGraph: {
    title: 'Red de Búsqueda Ciudadana – Adultos Mayores (Chile)',
    description: 'Ayúdanos a encontrar a adultos mayores extraviados en Chile. Iniciativa comunitaria gratuita.',
    siteName: 'Red de Búsqueda Ciudadana',
    locale: 'es_CL',
    type: 'website',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: '#DC2626',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es-CL">
      <body className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
        {/* Banner de emergencia 133 / 134 persistente y visible en todas las pantallas */}
        <EmergencyBanner />

        {/* Encabezado y navegación principal */}
        <Header />

        {/* Contenido dinámico */}
        <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-6 sm:py-8">
          {children}
        </main>

        {/* Pie de página legal y de contacto */}
        <Footer />
      </body>
    </html>
  );
}

