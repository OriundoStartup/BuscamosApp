'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  Compass,
  MapPin,
  AlertCircle,
  CheckCircle,
  RefreshCw,
  PhoneCall,
  Users,
} from 'lucide-react';
import ImageUploadCompress from '@/components/ImageUploadCompress';
import TurnstileWidget from '@/components/TurnstileWidget';
import BackLink from '@/components/ui/BackLink';
import { FIELD_CLASS } from '@/components/ui/styles';
import { AGE_LIMITS, EMERGENCY_CONTACTS, PHONE_MIN_LENGTH, PLACEHOLDER_PHOTO } from '@/lib/config/rules';
import type { SuggestedAlert } from '@/lib/types/database';
import { alertPath } from '@/lib/utils/alert-links';
import { cn } from '@/lib/utils/cn';
import { errorMessage } from '@/lib/utils/errors';
import { ALL_COMUNAS } from '@/lib/utils/chilean-data';

const PERSON_CONDITIONS = [
  'Desorientado/No recuerda nombre',
  'Tranquilo/Lúcido',
  'Requiere asistencia médica urgente',
];

export default function EncontradoPage() {
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [foundLocation, setFoundLocation] = useState('');
  const [comuna, setComuna] = useState('');
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [isGettingGps, setIsGettingGps] = useState(false);
  const [gpsMessage, setGpsMessage] = useState<string | null>(null);

  const [description, setDescription] = useState('');
  const [estimatedAge, setEstimatedAge] = useState<number | ''>('');
  const [reporterPhone, setReporterPhone] = useState('');
  const [consent, setConsent] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);
  const [matches, setMatches] = useState<SuggestedAlert[]>([]);

  // Geolocalización rápida del navegador con un toque
  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setGpsMessage('Geolocalización no soportada en este navegador.');
      return;
    }

    setIsGettingGps(true);
    setGpsMessage('Obteniendo coordenadas GPS...');

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude);
        setLng(pos.coords.longitude);
        setIsGettingGps(false);
        setGpsMessage('Ubicación GPS guardada de forma interna (escribe una referencia pública de calle abajo).');
      },
      (err) => {
        console.warn('Error GPS:', err);
        setIsGettingGps(false);
        setGpsMessage('No se pudo obtener GPS automático. Por favor escribe la referencia.');
      },
      { timeout: 8000, enableHighAccuracy: true }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!comuna) {
      setErrorMsg('Selecciona la comuna donde está la persona');
      return;
    }
    if (!foundLocation.trim()) {
      setErrorMsg('Por favor indica dónde encontraste a la persona');
      return;
    }
    if (!description) {
      setErrorMsg('Indica el estado de la persona');
      return;
    }
    if (reporterPhone.trim().length < PHONE_MIN_LENGTH) {
      setErrorMsg('Ingresa tu teléfono de contacto para que Carabineros o la familia te ubiquen');
      return;
    }
    if (!consent) {
      setErrorMsg('Debes aceptar el uso de tu teléfono solo para coordinar la búsqueda');
      return;
    }
    if (!turnstileToken) {
      setErrorMsg('Por favor completa la verificación de seguridad');
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await fetch('/api/found', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reporterPhone,
          estimatedAge: estimatedAge ? Number(estimatedAge) : null,
          foundLocation,
          comuna,
          lat,
          lng,
          description,
          photoBase64,
          turnstileToken,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Error al enviar reporte');
      }

      setMatches(data.potentialMatches || []);
      setSubmittedSuccess(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: unknown) {
      setErrorMsg(errorMessage(err, 'Error de conexión'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <BackLink />

      {submittedSuccess ? (
        /* Pantalla Inmediata de Confirmación e Instrucciones de Seguridad */
        <div className="space-y-6">
          <div className="p-6 sm:p-8 bg-emerald-50 border-3 border-emerald-400 rounded-3xl text-center space-y-4 shadow-lg">
            <CheckCircle className="w-16 h-16 text-emerald-600 mx-auto" />
            <h1 className="text-2xl sm:text-3xl font-black text-emerald-950">
              ¡Reporte recibido! Gracias por ayudar.
            </h1>
            <p className="text-base sm:text-lg text-emerald-900 font-medium leading-relaxed">
              Tu aviso fue registrado en la red. Si la persona está desorientada o vulnerable,{' '}
              <strong>QUÉDATE CON ELLA</strong> en un lugar seguro.
            </p>

            <div className="p-4 bg-white rounded-2xl border-2 border-emerald-200 flex flex-col sm:flex-row items-center justify-center gap-3">
              <span className="font-extrabold text-slate-900 text-sm sm:text-base">
                Llama ahora a las autoridades:
              </span>
              <div className="flex gap-2">
                <a
                  href={`tel:${EMERGENCY_CONTACTS.carabineros.phone}`}
                  className="px-4 py-2 bg-red-600 text-white font-black rounded-xl flex items-center gap-2 min-h-[48px]"
                >
                  <PhoneCall className="w-4 h-4" />
                  <span>{EMERGENCY_CONTACTS.carabineros.label}</span>
                </a>
                <a
                  href={`tel:${EMERGENCY_CONTACTS.pdi.phone}`}
                  className="px-4 py-2 bg-yellow-400 text-slate-900 font-black rounded-xl flex items-center gap-2 min-h-[48px]"
                >
                  <PhoneCall className="w-4 h-4" />
                  <span>{EMERGENCY_CONTACTS.pdi.label}</span>
                </a>
              </div>
            </div>
          </div>

          {/* Alertas coincidentes activas por misma comuna */}
          {matches.length > 0 && (
            <div className="bg-white rounded-3xl border-2 border-slate-200 p-6 space-y-4 shadow-md">
              <div className="flex items-center gap-2 text-red-600 font-black text-xl">
                <Users className="w-6 h-6" />
                <h2>¿Podría ser alguna de estas personas buscadas en {comuna}?</h2>
              </div>
              <p className="text-sm text-slate-600">
                Familias que buscan a un adulto mayor en el mismo sector:
              </p>

              <div className="space-y-3">
                {matches.map((m) => (
                  <div
                    key={m.id}
                    className="p-4 rounded-2xl border-2 border-slate-200 hover:border-slate-400 transition-all flex items-center gap-4 bg-slate-50"
                  >
                    <div className="relative w-16 h-16 rounded-xl overflow-hidden border border-slate-300 flex-shrink-0">
                      <Image
                        src={m.photo_url || PLACEHOLDER_PHOTO}
                        alt={m.full_name}
                        fill
                        sizes="64px"
                        className="object-cover"
                        unoptimized={(m.photo_url || PLACEHOLDER_PHOTO).startsWith('/')}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-black text-base text-slate-950 truncate">
                        {m.full_name} {m.nickname && `("${m.nickname}")`}
                      </h3>
                      <p className="text-xs font-bold text-slate-700">
                        {m.age} años · Extraviado en {m.comuna}
                      </p>
                      <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">
                        {m.physical_description}
                      </p>
                    </div>
                    <Link
                      href={alertPath(m.id)}
                      className="px-3 py-2 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-xl min-h-[44px] flex items-center flex-shrink-0"
                    >
                      Ver Alerta
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="text-center pt-4">
            <Link
              href="/"
              className="inline-block px-6 py-3 bg-slate-900 text-white font-bold rounded-2xl hover:bg-slate-800 min-h-[48px]"
            >
              Ir a la página principal
            </Link>
          </div>
        </div>
      ) : (
        /* Formulario ultrarrápido (<30 segundos con una mano) */
        <div className="bg-white rounded-3xl shadow-xl border-2 border-slate-200 p-6 sm:p-8 space-y-6">
          <div className="border-b border-slate-200 pb-4">
            <div className="flex items-center gap-3 text-emerald-600 mb-1">
              <Compass className="w-8 h-8" />
              <h1 className="text-2xl sm:text-3xl font-black text-slate-950">
                Encontré a Alguien Desorientado
              </h1>
            </div>
            <p className="text-slate-600 text-sm sm:text-base">
              Reporte de auxilio ultrarrápido. Toma menos de 30 segundos.
            </p>
          </div>

          {errorMsg && (
            <div className="p-4 bg-red-50 border-2 border-red-200 rounded-2xl flex items-center gap-3 text-red-800 text-sm font-semibold">
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* 1. Foto rápida con cámara */}
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200">
              <ImageUploadCompress
                onImageReady={(base64) => setPhotoBase64(base64)}
                cameraOnly={true}
                label="1. Tomar foto rápida con la cámara (Opcional pero muy útil)"
              />
            </div>

            {/* 2. Ubicación con botón 'Usar mi ubicación' */}
            <div className="space-y-3">
              <label className="block text-base font-bold text-slate-900">
                2. ¿Dónde está la persona ahora? <span className="text-red-600">*</span>
              </label>

              <button
                type="button"
                onClick={handleUseMyLocation}
                disabled={isGettingGps}
                className="w-full py-3.5 px-4 bg-blue-50 hover:bg-blue-100 text-blue-800 border-2 border-blue-300 rounded-xl font-extrabold flex items-center justify-center gap-2 min-h-[52px] transition-colors focus:ring-4 focus:ring-blue-300"
              >
                {isGettingGps ? (
                  <RefreshCw className="w-5 h-5 animate-spin text-blue-700" />
                ) : (
                  <MapPin className="w-5 h-5 text-blue-700" />
                )}
                <span>📍 Usar mi ubicación actual (GPS)</span>
              </button>

              {gpsMessage && (
                <p className="text-xs font-bold text-blue-800 text-center">{gpsMessage}</p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="found-comuna" className="block text-xs font-bold text-slate-700 mb-1">
                    Comuna <span className="text-red-600">*</span>
                  </label>
                  <select
                    id="found-comuna"
                    required
                    value={comuna}
                    onChange={(e) => setComuna(e.target.value)}
                    className={cn(FIELD_CLASS, 'font-semibold focus:ring-emerald-500')}
                  >
                    <option value="">Selecciona la comuna</option>
                    {ALL_COMUNAS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="found-ref" className="block text-xs font-bold text-slate-700 mb-1">
                    Calle o Referencia
                  </label>
                  <input
                    id="found-ref"
                    type="text"
                    required
                    value={foundLocation}
                    onChange={(e) => setFoundLocation(e.target.value)}
                    placeholder="Ej. Paradero 14, frente al banco"
                    className={cn(FIELD_CLASS, 'focus:ring-emerald-500')}
                  />
                </div>
              </div>
            </div>

            {/* 3. Estado de la persona y edad estimada */}
            <div className="space-y-3">
              <label className="block text-base font-bold text-slate-900">
                3. Estado de la persona <span className="text-red-600">*</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {PERSON_CONDITIONS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={description === option}
                    onClick={() => setDescription(option)}
                    className={`p-3 rounded-xl border-2 text-xs font-bold text-left min-h-[48px] transition-all ${
                      description === option
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-500'
                        : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>

              <div>
                <label htmlFor="estimated-age" className="block text-xs font-bold text-slate-700 mb-1">
                  Edad aproximada (opcional, mejora la búsqueda de coincidencias)
                </label>
                <input
                  id="estimated-age"
                  type="number"
                  min={AGE_LIMITS.min}
                  max={AGE_LIMITS.max}
                  value={estimatedAge}
                  onChange={(e) => setEstimatedAge(e.target.value ? Number(e.target.value) : '')}
                  placeholder="Ej. 75"
                  className={cn(FIELD_CLASS, 'sm:w-40 focus:ring-emerald-500')}
                />
              </div>
            </div>

            {/* 4. Teléfono de contacto de quien ayuda */}
            <div className="space-y-1">
              <label htmlFor="rep-phone" className="block text-base font-bold text-slate-900">
                4. Tu teléfono de contacto <span className="text-red-600">*</span>
              </label>
              <input
                id="rep-phone"
                type="tel"
                required
                value={reporterPhone}
                onChange={(e) => setReporterPhone(e.target.value)}
                placeholder="Ej. +56 9 1234 5678"
                className={cn(FIELD_CLASS, 'font-bold focus:ring-emerald-500')}
              />
              <p className="text-xs text-slate-500">
                Solo para que Carabineros o el familiar te llamen de inmediato.
              </p>
            </div>

            {/* Consentimiento Ley 19.628 / 21.719 */}
            <div className="p-3 bg-slate-100 rounded-xl border border-slate-300 flex items-start gap-3">
              <input
                id="found-consent"
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="w-6 h-6 mt-0.5 rounded border-2 border-slate-400 text-emerald-600 focus:ring-emerald-500 flex-shrink-0 cursor-pointer"
              />
              <label htmlFor="found-consent" className="text-xs sm:text-sm text-slate-800 leading-snug cursor-pointer">
                Autorizo que mi teléfono se resguarde de forma privada para coordinar la ubicación de esta persona conforme a la <strong>Ley 19.628</strong> y <strong>Ley 21.719</strong>. <span className="text-red-600">*</span>
              </label>
            </div>

            {/* CAPTCHA Turnstile */}
            <div>
              <TurnstileWidget onVerify={(t) => setTurnstileToken(t)} />
            </div>

            {/* Botón de Envío Gigante */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-5 px-6 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xl rounded-2xl shadow-xl flex items-center justify-center gap-3 transition-all min-h-[64px] focus:ring-4 focus:ring-yellow-400"
            >
              {isSubmitting ? (
                <>
                  <RefreshCw className="w-6 h-6 animate-spin text-white" />
                  <span>Enviando reporte...</span>
                </>
              ) : (
                <>
                  <CheckCircle className="w-7 h-7 text-yellow-300" />
                  <span>ENVIAR REPORTE AHORA</span>
                </>
              )}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

