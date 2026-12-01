import { create } from 'zustand';
import { GlossaryItem, TranslationStyle } from '../types/index.ts';

interface SettingsState {
  sourceLang: string;
  targetLang: string;
  style: TranslationStyle;
  defaultFont: string;
  defaultFontSize: number;
  glossary: GlossaryItem[];
  setSourceLang: (lang: string) => void;
  setTargetLang: (lang: string) => void;
  setStyle: (style: TranslationStyle) => void;
  addGlossaryItem: (item: Omit<GlossaryItem, 'id'>) => void;
  removeGlossaryItem: (id: string) => void;
}

export const useSettingsStore = create<SettingsState>((set) => ({
  sourceLang: 'auto',
  targetLang: 'uz', // Default: O'zbekcha (Lotin)
  style: 'casual',
  defaultFont: 'Comic Neue, sans-serif',
  defaultFontSize: 16,
  glossary: [
    { id: '1', term: 'Sensei', translation: 'Ustoz', category: 'character' },
    { id: '2', term: 'Senpai', translation: 'Katta o\'rtoq', category: 'character' },
    { id: '3', term: 'Jutsu', translation: 'Jutsu texnikasi', category: 'term' },
  ],
  setSourceLang: (sourceLang) => set({ sourceLang }),
  setTargetLang: (targetLang) => set({ targetLang }),
  setStyle: (style) => set({ style }),
  addGlossaryItem: (item) =>
    set((state) => ({
      glossary: [...state.glossary, { ...item, id: `gl_${Date.now()}` }],
    })),
  removeGlossaryItem: (id) =>
    set((state) => ({
      glossary: state.glossary.filter((g) => g.id !== id),
    })),
}));
