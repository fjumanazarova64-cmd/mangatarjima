import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BookOpen, Sparkles, Sun, Moon, Settings, FolderKanban, Zap } from 'lucide-react';
import { useThemeStore } from '../../store/useThemeStore.ts';

export const Navbar: React.FC = () => {
  const location = useLocation();
  const { isDark, toggleTheme } = useThemeStore();

  const navLinks = [
    { to: '/', label: 'Bosh Sahifa', icon: Sparkles },
    { to: '/app', label: 'Yuklash & Loyihalar', icon: FolderKanban },
    { to: '/settings', label: 'Sozlamalar', icon: Settings },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-rose-500/20 bg-white/75 dark:bg-[#090205]/80 backdrop-blur-2xl transition-all duration-300 shadow-[0_4px_30px_rgba(136,19,55,0.25)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* LOGO WITH CRIMSON BORDEAUX AURA */}
        <Link to="/" className="flex items-center gap-3 group">
          <div className="relative">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#6b0f26] via-[#be123c] to-[#ff1e56] flex items-center justify-center text-white shadow-glow group-hover:scale-105 group-hover:shadow-glow-crimson transition-all duration-300">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="absolute -inset-1 rounded-2xl bg-rose-600/30 blur-md group-hover:bg-[#ff1e56]/45 transition-all pointer-events-none -z-10" />
          </div>

          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-xl font-black tracking-tight bg-gradient-to-r from-slate-900 via-rose-700 to-rose-500 dark:from-white dark:via-rose-200 dark:to-[#ff1e56] bg-clip-text text-transparent">
                MangaUz
              </span>
              <span className="text-[10px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-500 dark:text-rose-300 border border-rose-500/35">
                7D AI
              </span>
            </div>
            <span className="text-[9px] font-semibold tracking-wider text-slate-500 dark:text-rose-300/60 uppercase">
              紅蓮翻訳 • Crimson Manga Studio
            </span>
          </div>
        </Link>

        {/* NAVIGATION LINKS */}
        <nav className="hidden md:flex items-center gap-1.5 p-1 rounded-2xl bg-rose-100/60 dark:bg-[#14050b]/80 border border-rose-200/70 dark:border-rose-500/20 backdrop-blur-md">
          {navLinks.map((link) => {
            const Icon = link.icon;
            const isActive = location.pathname === link.to;
            return (
              <Link
                key={link.to}
                to={link.to}
                className={`relative flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all duration-200 ${
                  isActive
                    ? 'text-white bg-gradient-to-r from-[#881337] via-[#be123c] to-[#e11d48] shadow-glow'
                    : 'text-slate-700 dark:text-rose-200/70 hover:text-rose-600 dark:hover:text-white hover:bg-rose-500/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{link.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* RIGHT ACTIONS */}
        <div className="flex items-center gap-3">
          {/* Theme toggle */}
          <button
            onClick={toggleTheme}
            aria-label="Rang rejimini almashtirish"
            className="p-2.5 rounded-xl border border-rose-200 dark:border-rose-500/25 bg-rose-50 dark:bg-[#16060c]/85 text-rose-700 dark:text-rose-200 hover:scale-105 hover:border-rose-500/60 transition-all"
          >
            {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-rose-600" />}
          </button>

          {/* Quick Upload CTA */}
          <Link
            to="/app"
            className="relative group overflow-hidden flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#881337] via-[#be123c] to-[#ff1e56] shadow-glow hover:shadow-glow-crimson transition-all active:scale-95"
          >
            <Zap className="w-4 h-4 text-rose-100 fill-rose-100" />
            <span>Manga / PDF Yuklash</span>
            <div className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/25 to-transparent pointer-events-none" />
          </Link>
        </div>
      </div>
    </header>
  );
};
