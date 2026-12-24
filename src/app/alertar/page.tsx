'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  UserX,
  AlertCircle,
  ShieldCheck,
  RefreshCw,
  Phone,
  MapPin,
  HeartPulse,
  ArrowLeft,
} from 'lucide-react';
import ImageUploadCompress from '@/components/ImageUploadCompress';
import TurnstileWidget from '@/components/TurnstileWidget';
import { CHILE_REGIONES, RegionData } from '@/lib/utils/chilean-data';

export default function AlertarPage() {
  const router = useRouter();

  // Campos del formulario
  const [fullName, setFullName] = useState('');
  const [nickname, setNickname] = useState('');
  const [age, setAge] = useState<number | ''>('');
  const [gender, setGender] = useState('No especificado');
  const [physicalDescription, setPhysicalDescription] = useState('');
  const [medicalNotes, setMedicalNotes] = useState('');
  const [selectedRegion, setSelectedRegion] = useState(
    'Región Metropolitana de Santiago'
  );
  const [comuna, setComuna] = useState('Santiago');
  const [lastSeenLocation, setLastSeenLocation] = useState('');
  const [lastSeenDate, setLastSeenDate] = useState(() => {
    const now = new Date();
    // Formato datetime-local en hora local (Chile UTC-3/-4), no UTC
    const offsetMs = now.getTimezoneOffset() * 60_000;
    return new Date(now.getTime() - offsetMs).toISOString().slice(0, 16);
  });
  const [contactPhone, setContactPhone] = useState('');
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string>('');

  // Estados de interfaz
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [globalError, setGlobalError] = useState<string | null>(null);

  // Lista de comunas según la región seleccionada
  const currentRegionObj = CHILE_REGIONES.find(
    (r: RegionData) => r.region === selectedRegion
  );
  const comunasOptions = currentRegionObj ? currentRegionObj.comunas : [];

  const handleRegionChange = (newRegion: string) => {
    setSelectedRegion(newRegion);
    const regionData = CHILE_REGIONES.find((r) => r.region === newRegion);
    if (regionData && regionData.comunas.length > 0) {
      setComuna(regionData.comunas[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGlobalError(null);
    setErrors({});

    // Validaciones locales rápidas
    const newErrors: Record<string, string> = {};
    if (!fullName.trim() || fullName.trim().length < 3) {
      newErrors.fullName = 'Ingresa el nombre completo (mínimo 3 caracteres)';
    }
    if (!age || Number(age) < 18 || Number(age) > 130) {
      newErrors.age = 'Ingresa una edad válida (18 a 130)';
    }
    if (!physicalDescription.trim() || physicalDescription.trim().length < 10) {
      newErrors.physicalDescription =
        'Describe la vestimenta y rasgos físicos (mínimo 10 caracteres)';
    }
    if (!lastSeenLocation.trim() || lastSeenLocation.trim().length < 3) {
      newErrors.lastSeenLocation = 'Indica una referencia de la última vez visto';
    }
    if (!contactPhone.trim() || contactPhone.trim().length < 8) {
      newErrors.contactPhone = 'Ingresa un teléfono válido de contacto (+56 9...)';
    }
    if (!consent) {
      newErrors.consent = 'Debes autorizar la difusión pública según la ley chilena';
    }
    if (!turnstileToken) {
      newErrors.turnstile = 'Por favor completa la verificación de seguridad';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      // Desplazarse al primer error
      window.scrollTo({ top: 100, behavior: 'smooth' });
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch('/api/alerts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fullName,
          nickname: nickname || null,
          age: Number(age),
          gender: gender === 'No especificado' ? null : gender,
          physicalDescription,
          medicalNotes: medicalNotes || null,
          lastSeenLocation,
          comuna,
          region: selectedRegion,
          lastSeenDate,
          photoBase64,
          contactPhone,
          consent,
          turnstileToken,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Error al procesar la alerta');
      }

      // Guardar el token secreto en localStorage para gestión posterior del creador
      if (result.manageToken && result.alertId) {
        try {
          localStorage.setItem(`manage_token_${result.alertId}`, result.manageToken);
        } catch (storageErr) {
          console.warn('No se pudo guardar token en localStorage:', storageErr);
        }

        // Redirigir usando fragmento (#token=...) para no enviar el secreto en logs/Referer HTTP
        router.push(`/alerta/${result.alertId}#token=${encodeURIComponent(result.manageToken)}`);
      } else {
        router.push('/');
      }
    } catch (err: any) {
      console.error('Error al enviar alerta:', err);
      setGlobalError(err.message || 'Error de conexión. Por favor reintenta.');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-slate-700 font-bold hover:text-slate-950 min-h-[44px]"
      >
        <ArrowLeft className="w-5 h-5" />
        <span>Volver al inicio</span>
      </Link>

      <div className="bg-white rounded-3xl shadow-xl border-2 border-slate-200 p-6 sm:p-8 space-y-6">
        {/* Cabecera del formulario */}
        <div className="border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3 text-red-600 mb-1">
            <UserX className="w-8 h-8" />
            <h1 className="text-2xl sm:text-3xl font-black text-slate-950">
              Publicar Alerta de Búsqueda
            </h1>
          </div>
          <p className="text-slate-600 text-sm sm:text-base">
            Completa los datos del familiar extraviado. La información será difundida de inmediato en la red ciudadana.
          </p>
        </div>

        {globalError && (
          <div className="p-4 bg-red-50 border-2 border-red-200 rounded-2xl flex items-start gap-3 text-red-800">
            <AlertCircle className="w-6 h-6 flex-shrink-0 mt-0.5" />
            <div className="text-sm font-semibold">{globalError}</div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6" noValidate>
          {/* 1. Fotografía reciente con cámara/archivo */}
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200">
            <ImageUploadCompress
              onImageReady={(base64) => setPhotoBase64(base64)}
              label="1. Fotografía reciente (Crucial para reconocimiento)"
            />
          </div>

          {/* 2. Datos personales */}
          <div className="space-y-4">
            <h2 className="text-lg font-black text-slate-900 border-b border-slate-100 pb-1">
              2. Datos de la Persona
            </h2>

            <div>
              <label htmlFor="full-name" className="block text-base font-bold text-slate-900 mb-1">
                Nombre y Apellidos <span className="text-red-600">*</span>
              </label>
              <input
                id="full-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ej. Carmen Gloria Muñoz Vidal"
                className="w-full p-3.5 bg-white border-2 border-slate-300 rounded-xl text-base focus:ring-2 focus:ring-red-500 min-h-[48px]"
              />
              {errors.fullName && (
                <p className="text-xs text-red-600 font-bold mt-1">{errors.fullName}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="nickname" className="block text-base font-bold text-slate-900 mb-1">
                  Apodo o cómo responde
                </label>
                <input
                  id="nickname"
                  type="text"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="Ej. Tita, Abuela Carmen"
                  className="w-full p-3.5 bg-white border-2 border-slate-300 rounded-xl text-base focus:ring-2 focus:ring-red-500 min-h-[48px]"
                />
              </div>

              <div>
                <label htmlFor="age" className="block text-base font-bold text-slate-900 mb-1">
                  Edad aproximada <span className="text-red-600">*</span>
                </label>
                <input
                  id="age"
                  type="number"
                  required
                  min={18}
                  max={130}
                  value={age}
                  onChange={(e) => setAge(e.target.value ? Number(e.target.value) : '')}
                  placeholder="Ej. 79"
                  className="w-full p-3.5 bg-white border-2 border-slate-300 rounded-xl text-base focus:ring-2 focus:ring-red-500 min-h-[48px]"
                />
                {errors.age && (
                  <p className="text-xs text-red-600 font-bold mt-1">{errors.age}</p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="gender" className="block text-base font-bold text-slate-900 mb-1">
                Género
              </label>
              <select
                id="gender"
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="w-full p-3.5 bg-white border-2 border-slate-300 rounded-xl text-base font-semibold focus:ring-2 focus:ring-red-500 min-h-[48px]"
              >
                <option value="No especificado">No especificado</option>
                <option value="Femenino">Femenino</option>
                <option value="Masculino">Masculino</option>
                <option value="Otro">Otro</option>
              </select>
            </div>
          </div>

          {/* 3. Rasgos y vestimenta */}
          <div className="space-y-4">
            <div>
              <label htmlFor="physical-desc" className="block text-base font-bold text-slate-900 mb-1">
                Descripción física y vestimenta <span className="text-red-600">*</span>
              </label>
              <textarea
                id="physical-desc"
                rows={3}
                required
                value={physicalDescription}
                onChange={(e) => setPhysicalDescription(e.target.value)}
                placeholder="Indica ropa que vestía, contextura, si usa lentes, bastón, color de pelo, etc."
                className="w-full p-3.5 bg-white border-2 border-slate-300 rounded-xl text-base focus:ring-2 focus:ring-red-500"
              />
              {errors.physicalDescription && (
                <p className="text-xs text-red-600 font-bold mt-1">{errors.physicalDescription}</p>
              )}
            </div>

            {/* Condición médica (protegida) */}
            <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200 space-y-2">
              <div className="flex items-center gap-2 text-amber-900 font-bold text-base">
                <HeartPulse className="w-5 h-5 text-amber-700" />
                <span>Condición médica prioritaria (Opcional)</span>
              </div>
              <p className="text-xs text-amber-800">
                Por protección de datos sensibles, esta información se usa para coordinar la asistencia si es encontrada y no se expondrá públicamente completa.
              </p>
              <input
                type="text"
                value={medicalNotes}
                onChange={(e) => setMedicalNotes(e.target.value)}
                placeholder="Ej. Demencia senil, Alzheimer, requiere insulina..."
                className="w-full p-3 bg-white border-2 border-amber-300 rounded-xl text-base focus:ring-2 focus:ring-amber-500 min-h-[48px]"
              />
            </div>
          </div>

          {/* 4. Lugar de desaparición */}
          <div className="space-y-4">
            <h2 className="text-lg font-black text-slate-900 border-b border-slate-100 pb-1 flex items-center gap-2">
              <MapPin className="w-5 h-5 text-red-600" />
              <span>3. Lugar de Desaparición</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="region-select" className="block text-base font-bold text-slate-900 mb-1">
                  Región
                </label>
                <select
                  id="region-select"
                  value={selectedRegion}
                  onChange={(e) => handleRegionChange(e.target.value)}
                  className="w-full p-3.5 bg-white border-2 border-slate-300 rounded-xl text-base font-semibold focus:ring-2 focus:ring-red-500 min-h-[48px]"
                >
                  {CHILE_REGIONES.map((r) => (
                    <option key={r.region} value={r.region}>
                      {r.region}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="comuna-form-select" className="block text-base font-bold text-slate-900 mb-1">
                  Comuna <span className="text-red-600">*</span>
                </label>
                <select
                  id="comuna-form-select"
                  value={comuna}
                  onChange={(e) => setComuna(e.target.value)}
                  className="w-full p-3.5 bg-white border-2 border-slate-300 rounded-xl text-base font-semibold focus:ring-2 focus:ring-red-500 min-h-[48px]"
                >
                  {comunasOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="last-seen-loc" className="block text-base font-bold text-slate-900 mb-1">
                Referencia de último lugar visto <span className="text-red-600">*</span>
              </label>
              <input
                id="last-seen-loc"
                type="text"
                required
                value={lastSeenLocation}
                onChange={(e) => setLastSeenLocation(e.target.value)}
                placeholder="Ej. Plaza de Armas, salida Metro Cal y Canto (NO pongas dirección particular)"
                className="w-full p-3.5 bg-white border-2 border-slate-300 rounded-xl text-base focus:ring-2 focus:ring-red-500 min-h-[48px]"
              />
              <p className="text-xs text-slate-500 mt-1">
                🛡️ Regla de seguridad: Por protección contra acoso o extorsiones, solo incluye referencias públicas de la zona.
              </p>
              {errors.lastSeenLocation && (
                <p className="text-xs text-red-600 font-bold mt-1">{errors.lastSeenLocation}</p>
              )}
            </div>

            <div>
              <label htmlFor="last-seen-time" className="block text-base font-bold text-slate-900 mb-1">
                Fecha y hora aproximada de extravío
              </label>
              <input
                id="last-seen-time"
                type="datetime-local"
                value={lastSeenDate}
                onChange={(e) => setLastSeenDate(e.target.value)}
                className="w-full p-3.5 bg-white border-2 border-slate-300 rounded-xl text-base font-semibold focus:ring-2 focus:ring-red-500 min-h-[48px]"
              />
            </div>
          </div>

          {/* 5. Contacto del familiar */}
          <div className="space-y-4">
            <h2 className="text-lg font-black text-slate-900 border-b border-slate-100 pb-1 flex items-center gap-2">
              <Phone className="w-5 h-5 text-emerald-600" />
              <span>4. Tu Teléfono de Contacto (Protegido)</span>
            </h2>

            <div>
              <label htmlFor="contact-phone" className="block text-base font-bold text-slate-900 mb-1">
                Teléfono móvil con WhatsApp <span className="text-red-600">*</span>
              </label>
              <input
                id="contact-phone"
                type="tel"
                required
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="Ej. +56 9 8765 4321"
                className="w-full p-3.5 bg-white border-2 border-slate-300 rounded-xl text-base font-bold focus:ring-2 focus:ring-emerald-500 min-h-[48px]"
              />
              <p className="text-xs text-slate-500 mt-1">
                🔒 Tu número NO será público en internet. Solo se facilitará el enlace directo de WhatsApp a personas que pulsen &quot;Lo he visto&quot;.
              </p>
              {errors.contactPhone && (
                <p className="text-xs text-red-600 font-bold mt-1">{errors.contactPhone}</p>
              )}
            </div>
          </div>

          {/* 6. Consentimiento Ley 19.628 / 21.719 */}
          <div className="p-4 bg-slate-100 rounded-2xl border-2 border-slate-300 space-y-3">
            <div className="flex items-start gap-3">
              <input
                id="consent-check"
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="w-6 h-6 mt-0.5 rounded border-2 border-slate-400 text-red-600 focus:ring-red-500 flex-shrink-0 cursor-pointer"
              />
              <label htmlFor="consent-check" className="text-sm font-semibold text-slate-800 leading-snug cursor-pointer">
                Declaro ser familiar o tutor autorizado y otorgo mi <strong>consentimiento expreso</strong> para la difusión pública de la fotografía y datos de búsqueda de la persona extraviada, en conformidad con la <strong>Ley 19.628</strong> y <strong>Ley 21.719</strong> sobre Protección de la Vida Privada de Chile. <span className="text-red-600">*</span>
              </label>
            </div>
            {errors.consent && (
              <p className="text-xs text-red-600 font-bold ml-9">{errors.consent}</p>
            )}
          </div>

          {/* 7. CAPTCHA Cloudflare Turnstile */}
          <div>
            <TurnstileWidget
              onVerify={(token) => setTurnstileToken(token)}
              onError={() => setGlobalError('Error al validar seguridad antibot')}
            />
            {errors.turnstile && (
              <p className="text-xs text-red-600 font-bold text-center">{errors.turnstile}</p>
            )}
          </div>

          {/* Botón de Envío */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-5 px-6 bg-red-600 hover:bg-red-700 text-white font-black text-xl rounded-2xl shadow-xl flex items-center justify-center gap-3 transition-all transform active:scale-[0.98] min-h-[64px] focus:ring-4 focus:ring-yellow-400 disabled:opacity-50"
          >
            {isSubmitting ? (
              <>
                <RefreshCw className="w-6 h-6 animate-spin text-white" />
                <span>Publicando alerta de emergencia...</span>
              </>
            ) : (
              <>
                <ShieldCheck className="w-7 h-7 text-yellow-300" />
                <span>PUBLICAR ALERTA AHORA</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}

