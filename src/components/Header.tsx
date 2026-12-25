'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Users, AlertCircle, Compass, Menu, X, ShieldAlert } from 'lucide-react';
import { SITE_CONFIG } from '@/lib/config/site';
import { cn } from '@/lib/utils/cn';

export default function Header() {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname();

  const navLinks = [
    { href: '/', label: 'Inicio / Alertas', icon: AlertCircle },
    { href: '/alertar', label: 'Buscar Familiar', icon: Users, badge: '🔴' },
    { href: '/encontrado', label: 'Reportar Hallazgo', icon: Compass, badge: '🟢' },
    { href: '/coincidencias', label: 'Coincidencias', icon: ShieldAlert },
  ];

  return (
    <header className="w-full bg-slate-900 text-white border-b border-slate-800">
      <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
        {/* Brand / Logo */}
        <Link
          href="/"
          className="flex items-center gap-3 focus:outline-none focus:ring-2 focus:ring-yellow-400 rounded-lg p-1"
        >
          <div className="w-10 h-10 rounded-full bg-red-600 flex items-center justify-center font-black text-xl text-white shadow-inner">
            🇨🇱
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-white leading-tight">
              {SITE_CONFIG.appName}
            </h1>
            <p className="text-xs text-slate-300 font-medium">
              {SITE_CONFIG.appSubtitle}
            </p>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-1" aria-label="Navegación principal">
          {navLinks.map((link) => {
            const Icon = link.icon;
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold transition-colors min-h-[48px]',
                  isActive
                    ? 'bg-slate-800 text-yellow-400 border border-slate-700'
                    : 'text-slate-200 hover:bg-slate-800 hover:text-white'
                )}
              >
                <Icon className="w-4 h-4" />
                <span>{link.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Mobile menu trigger */}
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          aria-expanded={isOpen}
          aria-label={isOpen ? 'Cerrar menú' : 'Abrir menú de navegación'}
          className="md:hidden flex items-center justify-center w-12 h-12 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 focus:ring-2 focus:ring-yellow-400"
        >
          {isOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {isOpen && (
        <nav
          className="md:hidden bg-slate-950 border-t border-slate-800 px-4 py-4 space-y-2"
          aria-label="Navegación móvil"
        >
          {navLinks.map((link) => {
            const Icon = link.icon;
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setIsOpen(false)}
                className={cn(
                  'flex items-center gap-3 px-4 py-3 rounded-xl text-base font-bold min-h-[52px] transition-colors',
                  isActive
                    ? 'bg-slate-800 text-yellow-400 border border-slate-700'
                    : 'text-slate-100 hover:bg-slate-900'
                )}
              >
                <Icon className="w-5 h-5 flex-shrink-0" />
                <span className="flex-1">{link.label}</span>
                {link.badge && <span className="text-sm">{link.badge}</span>}
              </Link>
            );
          })}
        </nav>
      )}
    </header>
  );
}

