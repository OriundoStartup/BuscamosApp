'use client';

import React, { useState, useRef } from 'react';
import { Camera, Image as ImageIcon, CheckCircle, RefreshCw, AlertCircle } from 'lucide-react';

interface ImageUploadCompressProps {
  onImageReady: (base64Image: string) => void;
  required?: boolean;
  label?: string;
  cameraOnly?: boolean;
}

export default function ImageUploadCompress({
  onImageReady,
  required = false,
  label = 'Fotografía reciente de la persona',
  cameraOnly = false,
}: ImageUploadCompressProps) {
  const [preview, setPreview] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [stats, setStats] = useState<{ originalKB: number; compressedKB: number } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Procesa y elimina metadatos EXIF renderizando en Canvas HTML5
  const processImageFile = async (file: File) => {
    setIsProcessing(true);
    setErrorMsg(null);

    try {
      const originalKB = Math.round(file.size / 1024);

      // Cargar archivo en objeto Image del navegador
      const img = new Image();
      const objectUrl = URL.createObjectURL(file);

      img.onload = () => {
        URL.revokeObjectURL(objectUrl);

        // Calcular dimensiones proporcionales (máx 1280px)
        const MAX_DIMENSION = 1280;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_DIMENSION) {
            height = Math.round((height * MAX_DIMENSION) / width);
            width = MAX_DIMENSION;
          }
        } else {
          if (height > MAX_DIMENSION) {
            width = Math.round((width * MAX_DIMENSION) / height);
            height = MAX_DIMENSION;
          }
        }

        // Crear canvas para el dibujo (elimina EXIF nativamente)
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setErrorMsg('No se pudo inicializar el procesador de imágenes.');
          setIsProcessing(false);
          return;
        }

        // Fondo blanco preventivo para transparencias
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);

        // Dibujar imagen (limpia EXIF GPS, timestamps y modelo de teléfono)
        ctx.drawImage(img, 0, 0, width, height);

        // Exportar como JPEG optimizado con calidad 0.85
        const compressedBase64 = canvas.toDataURL('image/jpeg', 0.85);

        // Calcular tamaño aproximado del base64 resultante
        const compressedKB = Math.round((compressedBase64.length * (3 / 4)) / 1024);

        setPreview(compressedBase64);
        setStats({ originalKB, compressedKB });
        setIsProcessing(false);

        // Notificar al componente padre
        onImageReady(compressedBase64);
      };

      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        setErrorMsg('El archivo seleccionado no es una imagen válida.');
        setIsProcessing(false);
      };

      img.src = objectUrl;
    } catch (err) {
      console.error('Error al procesar fotografía:', err);
      setErrorMsg('Error al procesar la fotografía.');
      setIsProcessing(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processImageFile(file);
    }
  };

  const resetImage = () => {
    setPreview(null);
    setStats(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    onImageReady('');
  };

  return (
    <div className="w-full space-y-2">
      <label className="block text-base font-bold text-slate-900">
        {label} {required && <span className="text-red-600">*</span>}
      </label>

      {/* Input oculto compatible con cámara de celular */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture={cameraOnly ? 'environment' : undefined}
        onChange={handleFileChange}
        className="hidden"
        id="camera-photo-input"
      />

      {!preview ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Botón Tomar Foto con Cámara */}
          <button
            type="button"
            onClick={() => {
              if (fileInputRef.current) {
                fileInputRef.current.setAttribute('capture', 'environment');
                fileInputRef.current.click();
              }
            }}
            disabled={isProcessing}
            className="flex items-center justify-center gap-3 p-4 bg-slate-900 text-white rounded-xl border-2 border-slate-700 hover:bg-slate-800 focus:ring-4 focus:ring-yellow-400 font-bold text-base min-h-[56px] shadow-sm transition-all"
          >
            {isProcessing ? (
              <RefreshCw className="w-6 h-6 animate-spin text-yellow-400" />
            ) : (
              <Camera className="w-6 h-6 text-yellow-400" />
            )}
            <span>Usar Cámara</span>
          </button>

          {/* Botón Seleccionar de Galería */}
          {!cameraOnly && (
            <button
              type="button"
              onClick={() => {
                if (fileInputRef.current) {
                  fileInputRef.current.removeAttribute('capture');
                  fileInputRef.current.click();
                }
              }}
              disabled={isProcessing}
              className="flex items-center justify-center gap-3 p-4 bg-white text-slate-900 rounded-xl border-2 border-slate-300 hover:bg-slate-50 focus:ring-4 focus:ring-slate-300 font-bold text-base min-h-[56px] shadow-sm transition-all"
            >
              <ImageIcon className="w-6 h-6 text-slate-700" />
              <span>Elegir de Galería</span>
            </button>
          )}
        </div>
      ) : (
        /* Vista previa y confirmación de sanitización */
        <div className="p-3 bg-slate-100 rounded-xl border-2 border-slate-300 flex items-center gap-4">
          <div className="relative w-24 h-24 rounded-lg overflow-hidden border border-slate-400 flex-shrink-0 bg-slate-200">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} alt="Vista previa" className="w-full h-full object-cover" />
          </div>

          <div className="flex-1 text-sm">
            <div className="flex items-center gap-1.5 text-emerald-700 font-bold">
              <CheckCircle className="w-4 h-4 flex-shrink-0" />
              <span>Foto optimizada sin metadatos EXIF</span>
            </div>
            {stats && (
              <p className="text-xs text-slate-600 mt-0.5">
                Reducida de {stats.originalKB} KB a {stats.compressedKB} KB (rápida para 4G).
              </p>
            )}
            <button
              type="button"
              onClick={resetImage}
              className="mt-2 text-xs font-bold text-red-600 hover:underline min-h-[44px] flex items-center"
            >
              Cambiar fotografía
            </button>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 text-red-800 rounded-lg text-sm">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <p className="text-xs text-slate-500">
        🛡️ Privacidad: Los metadatos de ubicación GPS de tu cámara se eliminan automáticamente en tu celular antes de subir la foto.
      </p>
    </div>
  );
}

