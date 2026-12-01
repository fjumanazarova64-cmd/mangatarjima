import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BookOpen, Sparkles, ArrowRight, ShieldCheck } from 'lucide-react';

export const Auth: React.FC<{ isRegister?: boolean }> = ({ isRegister = false }) => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Demo kirish
    navigate('/app');
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full p-8 rounded-3xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border shadow-2xl space-y-6">
        {/* Logo & title */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-brand-600 to-indigo-500 flex items-center justify-center text-white mx-auto shadow-glow">
            <BookOpen className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-black tracking-tight">
            {isRegister ? "MangaUz da ro'yxatdan o'tish" : "MangaUz ga kirish"}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Manga sahifalarini o'zbek tiliga erkin tarjima qiling
          </p>
        </div>

        {/* Daily limit badge */}
        <div className="p-3 rounded-xl bg-brand-500/10 border border-brand-500/20 text-brand-600 dark:text-brand-400 text-xs flex items-center gap-2">
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>Har bir yangi hisob uchun kunlik bepul 50 ta sahifa limiti mavjud.</span>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
              Email manzilingiz
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ismingiz@example.com"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
              Parol
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-brand-600 to-indigo-600 text-white font-semibold text-sm shadow-glow hover:opacity-95 active:scale-98 transition-all"
          >
            <span>{isRegister ? "Hisob yaratish" : "Tizimga kirish"}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="text-center text-xs text-slate-500">
          {isRegister ? (
            <span>
              Hisobingiz bormi?{' '}
              <Link to="/login" className="text-brand-500 font-semibold hover:underline">
                Kirish
              </Link>
            </span>
          ) : (
            <span>
              Hisobingiz yo'qmi?{' '}
              <Link to="/register" className="text-brand-500 font-semibold hover:underline">
                Ro'yxatdan o'tish
              </Link>
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
