import React, { useState } from 'react';
import { 
  Settings as SettingsIcon, 
  BookMarked, 
  Languages, 
  Type, 
  Plus, 
  Trash2, 
  Key, 
  ShieldCheck, 
  Check,
  Globe
} from 'lucide-react';
import { useSettingsStore } from '../store/useSettingsStore.ts';
import { TranslationStyle, SUPPORTED_LANGUAGES } from '../types/index.ts';

export const Settings: React.FC = () => {
  const { 
    style, 
    setStyle, 
    targetLang, 
    setTargetLang, 
    glossary, 
    addGlossaryItem, 
    removeGlossaryItem 
  } = useSettingsStore();

  const [newTerm, setNewTerm] = useState('');
  const [newTranslation, setNewTranslation] = useState('');
  const [newCategory, setNewCategory] = useState<'character' | 'location' | 'term'>('character');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTerm.trim() || !newTranslation.trim()) return;

    addGlossaryItem({
      term: newTerm.trim(),
      translation: newTranslation.trim(),
      category: newCategory,
    });

    setNewTerm('');
    setNewTranslation('');
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Header */}
      <div className="border-b border-slate-200 dark:border-dark-border pb-6">
        <h1 className="text-3xl font-extrabold tracking-tight flex items-center gap-3">
          <SettingsIcon className="w-8 h-8 text-brand-500" />
          <span>Tarjima & Til Sozlamalari</span>
        </h1>
        <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
          Maqsadli tarjima tili, tarjima uslubi va maxsus glossariyni boshqaring.
        </p>
      </div>

      {/* TARGET LANGUAGE SELECTION */}
      <div className="p-6 rounded-2xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border space-y-4">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <Globe className="w-5 h-5 text-brand-500" />
          <span>Asosiy Tarjima Tili (Ko'p tilli qo'llab-quvvatlash)</span>
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Manga va PDF sahifalarini qaysi tilga tarjima qilishni tanlang:
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 pt-2">
          {SUPPORTED_LANGUAGES.map((lang) => (
            <button
              key={lang.code}
              type="button"
              onClick={() => setTargetLang(lang.code)}
              className={`p-3 rounded-xl border text-left flex items-center gap-2 transition-all ${
                targetLang === lang.code
                  ? 'border-brand-500 bg-brand-500/10 text-brand-600 dark:text-brand-400 font-bold shadow-sm'
                  : 'border-slate-200 dark:border-dark-border text-slate-700 dark:text-slate-300 hover:border-brand-300'
              }`}
            >
              <span className="text-lg">{lang.flag}</span>
              <div className="truncate">
                <div className="text-xs truncate">{lang.nativeName}</div>
                <div className="text-[10px] text-slate-400 truncate">{lang.name}</div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* TRANSLATION STYLE */}
      <div className="p-6 rounded-2xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border space-y-4">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <Languages className="w-5 h-5 text-indigo-500" />
          <span>Tarjima Uslubi</span>
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          AI tarjima qilayotganda matn ohangi qanday bo'lishini belgilang:
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
          {[
            {
              id: 'casual' as TranslationStyle,
              title: "So'zlashuv (Tavsiya)",
              desc: "Jonli, tabiiy so'zlashuv tili. Manga va manhvalar uchun eng yaxshi variant.",
            },
            {
              id: 'youth' as TranslationStyle,
              title: "Yoshlar tili (Slang)",
              desc: "Zamonaviy iboralar va yoshlar jargonlari bilan qiziqarli tarjima.",
            },
            {
              id: 'formal' as TranslationStyle,
              title: "Rasmiy & Adabiy",
              desc: "Klassik adabiy qoidalarga qat'iy rioya qilingan jiddiy uslub.",
            },
          ].map((st) => (
            <div
              key={st.id}
              onClick={() => setStyle(st.id)}
              className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                style === st.id
                  ? 'border-brand-500 bg-brand-500/10 shadow-glow'
                  : 'border-slate-200 dark:border-dark-border hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-bold text-sm">{st.title}</span>
                {style === st.id && <Check className="w-4 h-4 text-brand-500" />}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {st.desc}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* GLOSSARY (LUG'AT) */}
      <div className="p-6 rounded-2xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border space-y-5">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2">
            <BookMarked className="w-5 h-5 text-brand-500" />
            <span>Glossariy / Maxsus Lug'at</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Personaj ismlari, joy nomlari va maxsus atamalar doim bir xil tarjima qilinishi uchun lug'atga kiriting.
          </p>
        </div>

        {/* Add form */}
        <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            type="text"
            placeholder="Asl atama (masalan: Naruto)"
            value={newTerm}
            onChange={(e) => setNewTerm(e.target.value)}
            className="sm:col-span-1 px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-xs focus:ring-2 focus:ring-brand-500 focus:outline-none"
          />

          <input
            type="text"
            placeholder="Tarjima shakli (Naruto)"
            value={newTranslation}
            onChange={(e) => setNewTranslation(e.target.value)}
            className="sm:col-span-2 px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-xs focus:ring-2 focus:ring-brand-500 focus:outline-none"
          />

          <button
            type="submit"
            className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white font-semibold text-xs shadow-glow transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Qo'shish</span>
          </button>
        </form>

        {/* Glossary Table */}
        <div className="overflow-x-auto border border-slate-200 dark:border-dark-border rounded-xl">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-dark-bg border-b border-slate-200 dark:border-dark-border text-slate-500 uppercase font-semibold">
              <tr>
                <th className="py-2.5 px-4">Asl atama</th>
                <th className="py-2.5 px-4">Belgilangan tarjima</th>
                <th className="py-2.5 px-4 text-right">Amal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-dark-border">
              {glossary.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-dark-hover/50">
                  <td className="py-3 px-4 font-semibold text-slate-800 dark:text-slate-200">
                    {item.term}
                  </td>
                  <td className="py-3 px-4 text-brand-600 dark:text-brand-400 font-medium">
                    {item.translation}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={() => removeGlossaryItem(item.id)}
                      className="text-slate-400 hover:text-rose-500 p-1 transition-colors"
                      title="O'chirish"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* API KEYS & CLOUD OCR INFO */}
      <div className="p-6 rounded-2xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border space-y-4">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <Key className="w-5 h-5 text-amber-500" />
          <span>AI & OCR Kalitlari</span>
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Server tomonida Claude 3.5 Sonnet yoki OpenAI Vision API kalitlari <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-dark-bg font-mono">server/.env</code> faylida saqlanadi. Kalit kiritilmagan holda ham platforma barcha tillarga mos avtomatik simulyatsiya bilan ishlayveradi.
        </p>

        <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>Foydalanuvchi ma'lumotlari xavfsiz va serverda cheksiz keshlanmaydi.</span>
        </div>
      </div>
    </div>
  );
};
