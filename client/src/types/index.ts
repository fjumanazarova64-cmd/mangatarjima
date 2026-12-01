export type TranslationStyle = 'casual' | 'formal' | 'youth';

export interface LanguageOption {
  code: string;
  name: string;
  nativeName: string;
  flag?: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'uz', name: 'Uzbek (Latin)', nativeName: "O'zbekcha (Lotin)", flag: '🇺🇿' },
  { code: 'uz-cyrl', name: 'Uzbek (Cyrillic)', nativeName: 'Ўзбекча (Кирилл)', flag: '🇺🇿' },
  { code: 'kaa', name: 'Karakalpak', nativeName: 'Qaraqalpaqsha', flag: '🇺🇿' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский', flag: '🇷🇺' },
  { code: 'en', name: 'English', nativeName: 'English', flag: '🇬🇧' },
  { code: 'tr', name: 'Turkish', nativeName: 'Türkçe', flag: '🇹🇷' },
  { code: 'kk', name: 'Kazakh', nativeName: 'Қазақша', flag: '🇰🇿' },
  { code: 'ky', name: 'Kyrgyz', nativeName: 'Кыргызча', flag: '🇰🇬' },
  { code: 'tg', name: 'Tajik', nativeName: 'Тоҷикӣ', flag: '🇹🇯' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語', flag: '🇯🇵' },
  { code: 'ko', name: 'Korean', nativeName: '한국어', flag: '🇰🇷' },
  { code: 'zh', name: 'Chinese', nativeName: '中文 (简体)', flag: '🇨🇳' },
  { code: 'de', name: 'German', nativeName: 'Deutsch', flag: '🇩🇪' },
  { code: 'fr', name: 'French', nativeName: 'Français', flag: '🇫🇷' },
  { code: 'es', name: 'Spanish', nativeName: 'Español', flag: '🇪🇸' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', flag: '🇸🇦' },
  { code: 'fa', name: 'Persian', nativeName: 'فارسی', flag: '🇮🇷' },
  { code: 'id', name: 'Indonesian', nativeName: 'Bahasa Indonesia', flag: '🇮🇩' },
  { code: 'vi', name: 'Vietnamese', nativeName: 'Tiếng Việt', flag: '🇻🇳' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português', flag: '🇵🇹' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano', flag: '🇮🇹' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', flag: '🇮🇳' },
];

export interface TextBlock {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  originalText: string;
  translatedText: string;
  fontSize: number;
  fontFamily: string;
  fontColor: string;
  backgroundColor?: string;
  alignment: 'center' | 'left' | 'right';
  bold?: boolean;
  italic?: boolean;
  confidence?: number;
}

export interface MangaPage {
  id: string;
  pageNumber: number;
  originalImageUrl: string;
  cleanImageUrl?: string;
  previewUrl: string;
  width: number;
  height: number;
  blocks: TextBlock[];
  status: 'idle' | 'processing' | 'completed' | 'error';
  errorMessage?: string;
}

export interface MangaProject {
  id: string;
  title: string;
  chapter?: string;
  sourceLang: string;
  targetLang: string;
  style: TranslationStyle;
  createdAt: string;
  updatedAt: string;
  pages: MangaPage[];
}

export interface GlossaryItem {
  id: string;
  term: string;
  translation: string;
  category?: 'character' | 'location' | 'term';
}
