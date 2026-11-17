import { NextRequest, NextResponse } from 'next/server';
import { getAdminClient } from '@/lib/supabase/admin';
import { buildWhatsAppLink } from '@/lib/utils/phone';
import { checkRateLimit } from '@/lib/utils/security';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const alertId = params.id;
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0] || '127.0.0.1';

    // Anti-scraping rate limit
    const rateLimit = checkRateLimit(`contact_${ip}`, 15, 60);
    if (!rateLimit.success) {
      return NextResponse.json(
        { error: 'Demasiadas consultas de contacto. Por favor aguarda un momento.' },
        { status: 429 }
      );
    }

    const admin = getAdminClient();
    const { data, error } = await admin
      .from('missing_alerts')
      .select('full_name, contact_phone, is_hidden, status')
      .eq('id', alertId)
      .single();

    if (error || !data || data.is_hidden || data.status !== 'active') {
      return NextResponse.json(
        { error: 'La alerta solicitada no está disponible para contacto' },
        { status: 404 }
      );
    }

    const message = `Hola, me comunico respecto a la alerta de búsqueda de ${data.full_name} publicada en la Red de Búsqueda Ciudadana. Tengo información que podría ser de ayuda.`;
    const whatsappUrl = buildWhatsAppLink(data.contact_phone, message);

    return NextResponse.json({
      success: true,
      whatsappUrl,
      targetName: data.full_name,
    });
  } catch (err) {
    console.error('Error en GET /api/alerts/[id]/contact:', err);
    return NextResponse.json({ error: 'Error del servidor' }, { status: 500 });
  }
}

