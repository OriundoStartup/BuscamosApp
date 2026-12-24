import type { Metadata, Viewport } from 'next';
import './globals.css';
import EmergencyBanner from '@/components/EmergencyBanner';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { SITE_CONFIG } from '@/lib/config/site';

export const metadata: Metadata = {
  title: `${SITE_CONFIG.appName} – Adultos Mayores (Chile)`,
  description:
    'Alerta y reporte comunitario rápido de adultos mayores extraviados o desorientados en Chile. Complementario a Carabineros (133) y PDI (134).',
  applicationName: SITE_CONFIG.appName,
  authors: [{ name: SITE_CONFIG.responsibleName }],
  keywords: ['adultos mayores', 'extravío', 'desaparecidos chile', 'carabineros 133', 'pdi 134', 'búsqueda ciudadana'],
  metadataBase: new URL(SITE_CONFIG.siteUrl),
  openGraph: {
    title: `${SITE_CONFIG.appName} – Adultos Mayores (Chile)`,
    description: 'Ayúdanos a encontrar a adultos mayores extraviados en Chile. Iniciativa comunitaria gratuita.',
    siteName: SITE_CONFIG.appName,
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
        <EmergencyBanner />
        <Header />
        <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-6 sm:py-8">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
