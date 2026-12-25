import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export default function BackLink({ label = 'Volver al inicio' }: { label?: string }) {
  return (
    <Link
      href="/"
      className="inline-flex items-center gap-2 text-slate-700 font-bold hover:text-slate-950 min-h-[48px]"
    >
      <ArrowLeft className="w-5 h-5" />
      <span>{label}</span>
    </Link>
  );
}
