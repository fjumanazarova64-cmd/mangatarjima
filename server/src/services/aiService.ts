import { TextBlock } from '../types/index.js';
import { detectTextWithTesseract } from './ocrService.js';

const LANGUAGE_NAMES: Record<string, string> = {
  uz: "O'zbek tili (Lotin yozuvi)",
  'uz-cyrl': 'Ўзбек тили (Кирилл ёзуви)',
  kaa: 'Qoraqalpoq tili (Qaraqalpaqsha)',
  ru: 'Русский язык',
  en: 'English language',
  tr: 'Türkçe',
  kk: 'Қазақ тілі',
  ky: 'Кыргыз тили',
  tg: 'Забони тоҷикӣ',
  ja: '日本語',
  ko: '한국어',
  zh: '中文 (简体)',
  de: 'Deutsch',
  fr: 'Français',
  es: 'Español',
  ar: 'العربية',
  fa: 'فارسی',
  id: 'Bahasa Indonesia',
  vi: 'Tiếng Việt',
  pt: 'Português',
  it: 'Italiano',
  hi: 'हिन्दी',
};

/**
 * Matnni erkin va tezkor tarjima qilish
 */
async function translateTextOnline(text: string, targetLang: string = 'uz'): Promise<string> {
  const clean = text.trim();
  if (!clean) return '';

  const langCode = targetLang === 'uz-cyrl' ? 'ru' : targetLang === 'kaa' ? 'uz' : targetLang;

  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(
      langCode
    )}&dt=t&q=${encodeURIComponent(clean)}`;
    const res = await fetch(url);
    if (res.ok) {
      const data: any = await res.json();
      const translated = data[0]?.map((s: any) => s[0]).join('') || clean;
      return translated;
    }
  } catch (e) {
    // offline yoki tarmoq xatosi
  }
  return clean;
}

/**
 * AI va OCR Servisi
 */
export class AiService {
  /**
   * Manga sahifasini tahlil qilish:
   * 1. Haqiqiy matn pufakchalarini topish (Bounding box)
   * 2. Asl matnni o'qish
   * 3. Tarjima qilish
   * 4. Eski matn o'rniga yangisini joylashtirish
   */
  static async analyzeAndTranslate(
    imageBuffer: Buffer,
    mimeType: string,
    options: {
      sourceLang?: string;
      targetLang?: string;
      style?: 'casual' | 'formal' | 'youth';
      glossary?: Record<string, string>;
    } = {}
  ): Promise<TextBlock[]> {
    const anthropicKey = process.env.ANTHROPIC_API_KEY;
    const openaiKey = process.env.OPENAI_API_KEY;

    // 1-VARIANT: Agar haqiqiy Claude API kaliti bo'lsa
    if (anthropicKey && anthropicKey !== 'your_anthropic_api_key_here') {
      try {
        const blocks = await this.callAnthropicVision(imageBuffer, mimeType, options, anthropicKey);
        if (blocks.length > 0) return blocks;
      } catch (err) {
        console.warn("Claude API xatosi, lokal OCR ga o'tilmoqda:", err);
      }
    }

    // 2-VARIANT: Agar OpenAI API kaliti bo'lsa
    if (openaiKey && openaiKey !== 'your_openai_api_key_here') {
      try {
        const blocks = await this.callOpenAiVision(imageBuffer, mimeType, options, openaiKey);
        if (blocks.length > 0) return blocks;
      } catch (err) {
        console.warn("OpenAI API xatosi, lokal OCR ga o'tilmoqda:", err);
      }
    }

    // 3-VARIANT: Tezlashtirilgan Tesseract OCR va parallel tarjima
    try {
      const detected = await detectTextWithTesseract(imageBuffer);

      if (detected.length > 0) {
        const targetLanguage = options.targetLang || 'uz';

        // Barcha bloklarni parallel tarjima qilamiz (tezlik 3x oshadi)
        const blocks: TextBlock[] = await Promise.all(
          detected.map(async (item, i) => {
            const translated = await translateTextOnline(item.text, targetLanguage);
            return {
              id: `blk_${Date.now()}_${i + 1}`,
              x: item.x,
              y: item.y,
              width: Math.max(90, item.width),
              height: Math.max(40, item.height),
              originalText: item.text,
              translatedText: translated || item.text,
              fontSize: Math.min(22, Math.max(12, Math.round(item.height / 3.4))),
              fontFamily: 'Comic Neue, sans-serif',
              fontColor: '#000000',
              backgroundColor: 'transparent',
              alignment: 'center',
              bold: true,
              cleanBox: item.cleanBox,
            } as any;
          })
        );
        return blocks;
      }
    } catch (ocrErr) {
      console.warn('Lokal OCR bajarishda xatolik:', ocrErr);
    }

    return [];
  }

  /**
   * Claude 3.5 Sonnet Vision orqali
   */
  private static async callAnthropicVision(
    imageBuffer: Buffer,
    mimeType: string,
    options: any,
    apiKey: string
  ): Promise<TextBlock[]> {
    const base64Data = imageBuffer.toString('base64');
    const targetLangCode = options.targetLang || 'uz';
    const targetLangName = LANGUAGE_NAMES[targetLangCode] || targetLangCode;

    const prompt = `Sen professional manga/komiks tarjimoni va matn analizatorisan.
Ushbu manga sahifasidagi dialog pufakchalarini aniq top:
1. Har bir dialog pufakchasi (speech bubble) ichidagi asl matn joylashgan aniq to'rtburchakni (x, y, width, height piksellarda) aniqla.
2. Asl matnni o'qi.
3. Matnni MAQSADLI TILGA (${targetLangName}) professional tarjima qil. Uslub: ${options.style || 'so\'zlashuv'}.
Glossariy qoidalari: ${JSON.stringify(options.glossary || {})}

Faqat JSON formatda quyidagi strukturada qaytar:
[
  {
    "id": "block_1",
    "x": 100,
    "y": 150,
    "width": 180,
    "height": 120,
    "originalText": "original text here",
    "translatedText": "Tarjima matni",
    "fontSize": 16,
    "alignment": "center"
  }
]`;

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 2000,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image',
                source: {
                  type: 'base64',
                  media_type: mimeType,
                  data: base64Data,
                },
              },
              {
                type: 'text',
                text: prompt,
              },
            ],
          },
        ],
      }),
    });

    const data: any = await response.json();
    const contentText = data.content?.[0]?.text || '[]';
    const jsonMatch = contentText.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return [];
  }

  /**
   * OpenAI GPT-4o Vision orqali
   */
  private static async callOpenAiVision(
    imageBuffer: Buffer,
    mimeType: string,
    options: any,
    apiKey: string
  ): Promise<TextBlock[]> {
    const base64Data = imageBuffer.toString('base64');
    const targetLangCode = options.targetLang || 'uz';
    const targetLangName = LANGUAGE_NAMES[targetLangCode] || targetLangCode;

    const prompt = `Manga sahifasini tahlil qil va speech bubble ichidagi matnni aniqlab, ${targetLangName} tiliga tarjima qil. Faqat JSON massiv qaytar: [{ "id": "1", "x": 100, "y": 120, "width": 150, "height": 90, "originalText": "...", "translatedText": "...", "fontSize": 16, "alignment": "center" }]`;

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o',
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              {
                type: 'image_url',
                image_url: { url: `data:${mimeType};base64,${base64Data}` },
              },
            ],
          },
        ],
        max_tokens: 1800,
      }),
    });

    const data: any = await response.json();
    const content = data.choices?.[0]?.message?.content || '[]';
    const jsonMatch = content.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return [];
  }
}
