import React from 'react';
import { BookOpen, Heart, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';

export const Footer: React.FC = () => {
  return (
    <footer className="relative z-10 border-t border-rose-500/20 bg-white/80 dark:bg-[#090205]/85 backdrop-blur-xl transition-colors duration-200 mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
          {/* Logo & Info */}
          <div className="md:col-span-2">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-[#881337] to-[#e11d48] flex items-center justify-center text-white shadow-glow">
                <BookOpen className="w-4 h-4" />
              </div>
              <span className="text-lg font-bold bg-gradient-to-r from-rose-500 to-rose-300 bg-clip-text text-transparent">
                MangaUz
              </span>
            </div>
            <p className="text-sm text-slate-600 dark:text-rose-200/70 max-w-sm leading-relaxed mb-4">
              Manga, manhwa va manhua PDF kitoblarini avtomatik o'zbek tiliga tarjima qilish, pufakchalarni tozalash va tayyor PDF formatda eksport qilish platformasi.
            </p>
            <div className="flex items-center gap-2 text-xs text-amber-500 bg-rose-950/30 border border-rose-500/25 px-3 py-2 rounded-lg max-w-md">
              <ShieldAlert className="w-4 h-4 shrink-0 text-rose-400" />
              <span className="text-rose-200/80">Faqat shaxsiy yoki ruxsat berilgan mangalarni tarjima qilish tavsiya etiladi.</span>
            </div>
          </div>

          {/* Sahifalar */}
          <div>
            <h4 className="text-xs font-semibold text-rose-400 uppercase tracking-wider mb-3">Sahifalar</h4>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-rose-100/80">
              <li><Link to="/" className="hover:text-rose-400 transition-colors">Asosiy sahifa</Link></li>
              <li><Link to="/app" className="hover:text-rose-400 transition-colors">Yuklash & Tahrir</Link></li>
              <li><Link to="/settings" className="hover:text-rose-400 transition-colors">Sozlamalar & Glossariy</Link></li>
              <li><Link to="/login" className="hover:text-rose-400 transition-colors">Foydalanuvchi hisobi</Link></li>
            </ul>
          </div>

          {/* Texnologiyalar */}
          <div>
            <h4 className="text-xs font-semibold text-rose-400 uppercase tracking-wider mb-3">Texnologiyalar</h4>
            <ul className="space-y-1.5 text-xs text-slate-500 dark:text-rose-200/60">
              <li>React 18 + Vite + TypeScript</li>
              <li>Python FastAPI + PyMuPDF</li>
              <li>Text-First OCR + Vision AI</li>
              <li>No-Box OpenCV Inpainting</li>
              <li>Lossless img2pdf Export</li>
            </ul>
          </div>
        </div>

        <div className="pt-8 border-t border-rose-500/15 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 dark:text-rose-200/50 gap-4">
          <p>© {new Date().getFullYear()} MangaUz Crimson Studio. Barcha huquqlar himoyalangan.</p>
          <p className="flex items-center gap-1">
            Manga ishqibozlari uchun <Heart className="w-3.5 h-3.5 text-[#ff1e56] fill-[#ff1e56] animate-pulse" /> mehr bilan yaratildi.
          </p>
        </div>
      </div>
    </footer>
  );
};
