export interface TextBlock {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  originalText: string;
  translatedText: string;
  sourceLang?: string;
  targetLang?: string;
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
  style: 'casual' | 'formal' | 'youth';
  createdAt: string;
  updatedAt: string;
  pages: MangaPage[];
}
