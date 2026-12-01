import React, { useState, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { 
  Undo2, 
  Redo2, 
  ZoomIn, 
  ZoomOut, 
  Sparkles, 
  Download, 
  SlidersHorizontal, 
  Trash2, 
  Plus, 
  RefreshCw, 
  Eye, 
  ChevronLeft, 
  ChevronRight, 
  Type, 
  AlignLeft, 
  AlignCenter, 
  AlignRight, 
  Bold, 
  Italic, 
  Check, 
  BookOpen,
  SplitSquareVertical,
  Languages,
  Layers
} from 'lucide-react';
import { useProjectStore } from '../store/useProjectStore.ts';
import { useSettingsStore } from '../store/useSettingsStore.ts';
import { processPage, retranslateText } from '../services/api.ts';
import { generateMangaPdf, downloadPdfBlob } from '../services/pdfService.ts';
import { TextBlock, SUPPORTED_LANGUAGES } from '../types/index.ts';

export const Editor: React.FC = () => {
  const { projectId } = useParams();
  const { 
    currentProject, 
    selectedPageIndex, 
    selectedBlockId, 
    setSelectedPageIndex, 
    setSelectedBlockId, 
    updatePage, 
    updateTextBlock, 
    addTextBlock, 
    removeTextBlock, 
    undo, 
    redo,
    history
  } = useProjectStore();

  const { targetLang, setTargetLang, style, glossary } = useSettingsStore();

  const [zoom, setZoom] = useState(1);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isProcessingAll, setIsProcessingAll] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfQuality, setPdfQuality] = useState<'low' | 'medium' | 'high'>('high');
  const [showPdfModal, setShowPdfModal] = useState(false);
  const [showOriginal, setShowOriginal] = useState(false);
  const [isRetranslating, setIsRetranslating] = useState(false);

  // Dragging state for canvas text block
  const [draggingBlockId, setDraggingBlockId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  const canvasContainerRef = useRef<HTMLDivElement>(null);

  const currentPage = currentProject?.pages[selectedPageIndex];
  const selectedBlock = currentPage?.blocks.find((b) => b.id === selectedBlockId);

  // Faqat joriy sahifani avtomatik OCR + Inpainting + Tarjima qilish
  const handleAutoProcessPage = async () => {
    if (!currentPage) return;
    setIsProcessing(true);

    try {
      const glossaryMap: Record<string, string> = {};
      glossary.forEach((g) => {
        glossaryMap[g.term] = g.translation;
      });

      const result = await processPage(currentPage.originalImageUrl, {
        style,
        targetLang,
        glossary: glossaryMap,
      });

      updatePage(currentPage.id, {
        cleanImageUrl: result.cleanImageUrl,
        blocks: result.blocks,
        status: 'completed',
      });
    } catch (err: any) {
      console.error(err);
      alert(err.message || 'Tarjima jarayonida xatolik yuz berdi');
    } finally {
      setIsProcessing(false);
    }
  };

  // Butun bobdagi barcha sahifalarni ketma-ket avtomatik tarjima qilish
  const handleAutoProcessAllPages = async () => {
    if (!currentProject || currentProject.pages.length === 0) return;
    setIsProcessingAll(true);

    const glossaryMap: Record<string, string> = {};
    glossary.forEach((g) => {
      glossaryMap[g.term] = g.translation;
    });

    for (let i = 0; i < currentProject.pages.length; i++) {
      const page = currentProject.pages[i];
      try {
        const result = await processPage(page.originalImageUrl, {
          style,
          targetLang,
          glossary: glossaryMap,
        });

        updatePage(page.id, {
          cleanImageUrl: result.cleanImageUrl,
          blocks: result.blocks,
          status: 'completed',
        });
      } catch (err) {
        console.error(`Sahifa #${i + 1} tarjima xatosi:`, err);
      }
    }

    setIsProcessingAll(false);
  };

  // Faqat bitta blokni qayta tarjima qilish
  const handleRetranslate = async () => {
    if (!currentPage || !selectedBlock) return;
    setIsRetranslating(true);
    try {
      const newText = await retranslateText(selectedBlock.originalText, targetLang, style);
      updateTextBlock(currentPage.id, selectedBlock.id, {
        translatedText: newText,
      });
    } catch (e) {
      console.error(e);
    } finally {
      setIsRetranslating(false);
    }
  };

  // Yangi bo'sh blok qo'shish
  const handleAddNewBlock = () => {
    if (!currentPage) return;
    const newBlock: TextBlock = {
      id: `blk_${Date.now()}`,
      x: 100,
      y: 100,
      width: 180,
      height: 80,
      originalText: 'New text',
      translatedText: "Yangi matn",
      fontSize: 16,
      fontFamily: 'Comic Neue, sans-serif',
      fontColor: '#000000',
      backgroundColor: '#ffffff',
      alignment: 'center',
      bold: true,
    };
    addTextBlock(currentPage.id, newBlock);
  };

  // PDF eksport qilish (Tozalangan fon + o'z joyiga qo'yilgan tarjimalar)
  const handleExportPdf = async () => {
    if (!currentProject || currentProject.pages.length === 0) return;
    setIsExportingPdf(true);
    try {
      const pdfBytes = await generateMangaPdf(currentProject.pages, { quality: pdfQuality });
      const filename = `${currentProject.title}_${currentProject.chapter || 'bob'}_[${targetLang.toUpperCase()}].pdf`;
      downloadPdfBlob(pdfBytes, filename);
      setShowPdfModal(false);
    } catch (e) {
      console.error(e);
      alert('PDF yaratishda xatolik yuz berdi');
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Sichqoncha bilan blokni surish (Dragging logic)
  const onBlockMouseDown = (e: React.MouseEvent, block: TextBlock) => {
    e.stopPropagation();
    setSelectedBlockId(block.id);
    setDraggingBlockId(block.id);

    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setDragOffset({
      x: (e.clientX - rect.left) / zoom,
      y: (e.clientY - rect.top) / zoom,
    });
  };

  const onCanvasMouseMove = (e: React.MouseEvent) => {
    if (!draggingBlockId || !currentPage || !canvasContainerRef.current) return;

    const containerRect = canvasContainerRef.current.getBoundingClientRect();
    const newX = Math.round((e.clientX - containerRect.left) / zoom - dragOffset.x);
    const newY = Math.round((e.clientY - containerRect.top) / zoom - dragOffset.y);

    updateTextBlock(currentPage.id, draggingBlockId, {
      x: Math.max(0, newX),
      y: Math.max(0, newY),
    });
  };

  const onCanvasMouseUp = () => {
    setDraggingBlockId(null);
  };

  if (!currentProject) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-center">
        <h2 className="text-xl font-bold mb-3">Loyiha topilmadi</h2>
        <p className="text-sm text-slate-500 mb-6">Iltimos, avval boshqaruv panelidan loyihani tanlang yoki yuklang.</p>
        <Link to="/app" className="px-5 py-2.5 rounded-xl bg-brand-600 text-white font-semibold text-sm">
          Boshqaruv paneliga o'tish
        </Link>
      </div>
    );
  }

  const displayedImageUrl = showOriginal 
    ? currentPage?.originalImageUrl 
    : (currentPage?.cleanImageUrl || currentPage?.originalImageUrl);

  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col bg-slate-100 dark:bg-dark-bg select-none">
      {/* TOP ACTION BAR */}
      <div className="h-14 border-b border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card px-4 flex items-center justify-between shrink-0 z-20">
        {/* Left: Project title & page indicator */}
        <div className="flex items-center gap-3">
          <Link
            to="/app"
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-dark-hover text-slate-500"
            title="Boshqaruv paneliga qaytish"
          >
            <ChevronLeft className="w-5 h-5" />
          </Link>
          <div>
            <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <span className="line-clamp-1">{currentProject.title}</span>
              <span className="text-xs px-2 py-0.5 rounded-md bg-brand-500/10 text-brand-500 font-semibold">
                {currentProject.chapter}
              </span>
            </h2>
            <span className="text-xs text-slate-400">
              Sahifa {selectedPageIndex + 1} / {currentProject.pages.length}
            </span>
          </div>
        </div>

        {/* Center: Tools (Language, Undo, Redo, Zoom, Original toggle) */}
        <div className="flex items-center gap-1 sm:gap-2">
          {/* Target language selector */}
          <div className="hidden lg:flex items-center gap-1.5 px-2 py-1 bg-slate-100 dark:bg-dark-hover rounded-xl text-xs">
            <Languages className="w-3.5 h-3.5 text-brand-500" />
            <select
              value={targetLang}
              onChange={(e) => setTargetLang(e.target.value)}
              className="bg-transparent font-bold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code} className="dark:bg-dark-card">
                  {lang.flag} {lang.nativeName}
                </option>
              ))}
            </select>
          </div>

          <div className="h-4 w-px bg-slate-200 dark:bg-dark-border mx-1" />

          <button
            onClick={undo}
            disabled={history.past.length === 0}
            className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-hover disabled:opacity-30 disabled:pointer-events-none"
            title="Orqaga (Undo)"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            onClick={redo}
            disabled={history.future.length === 0}
            className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-hover disabled:opacity-30 disabled:pointer-events-none"
            title="Oldinga (Redo)"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <div className="h-4 w-px bg-slate-200 dark:bg-dark-border mx-1" />

          {/* Zoom controls */}
          <button
            onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.1).toFixed(1))))}
            className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-hover"
            title="Kichraytirish"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="text-xs font-mono w-12 text-center text-slate-500">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.1).toFixed(1))))}
            className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-hover"
            title="Kattalashtirish"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          <div className="h-4 w-px bg-slate-200 dark:bg-dark-border mx-1" />

          {/* Toggle original view */}
          <button
            onClick={() => setShowOriginal(!showOriginal)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              showOriginal
                ? 'bg-amber-500 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-hover'
            }`}
            title="Original rasmni ko'rish"
          >
            <SplitSquareVertical className="w-3.5 h-3.5" />
            <span className="hidden md:inline">
              {showOriginal ? 'Asl rasm' : 'Tarjima holati'}
            </span>
          </button>
        </div>

        {/* Right: AI Process & PDF Export */}
        <div className="flex items-center gap-2">
          {/* Sahifani tarjima qilish */}
          <button
            onClick={handleAutoProcessPage}
            disabled={isProcessing || isProcessingAll || !currentPage}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-brand-600 to-indigo-600 text-white text-xs font-semibold shadow-glow hover:opacity-95 disabled:opacity-50 transition-all"
            title="Faqat joriy sahifani tozalab tarjima qilish"
          >
            <Sparkles className={`w-3.5 h-3.5 ${isProcessing ? 'animate-spin' : ''}`} />
            <span>{isProcessing ? 'Tarjima...' : 'Sahifani Tarjima'}</span>
          </button>

          {/* Barcha sahifalarni avtomatik tarjima qilish */}
          <button
            onClick={handleAutoProcessAllPages}
            disabled={isProcessing || isProcessingAll}
            className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 text-xs font-semibold transition-all disabled:opacity-50"
            title="Butun bobdagi barcha sahifalarni ketma-ket tarjima qilish"
          >
            <Layers className={`w-3.5 h-3.5 ${isProcessingAll ? 'animate-spin' : ''}`} />
            <span>{isProcessingAll ? 'Hammasi tarjima...' : 'Barcha Sahifalar'}</span>
          </button>

          {/* PDF yuklab olish */}
          <button
            onClick={() => setShowPdfModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-200 dark:bg-dark-hover hover:bg-slate-300 text-slate-800 dark:text-slate-100 text-xs font-semibold transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">PDF</span>
          </button>

          <Link
            to={`/reader/${currentProject.id}`}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-dark-hover text-slate-500"
            title="O'qish rejimiga o'tish"
          >
            <BookOpen className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {/* MAIN WORKSPACE: SIDEBAR + CANVAS + INSPECTOR */}
      <div className="flex-1 flex overflow-hidden">
        {/* LEFT SIDEBAR: PAGE THUMBNAILS */}
        <div className="w-24 md:w-36 bg-white dark:bg-dark-card border-r border-slate-200 dark:border-dark-border flex flex-col shrink-0">
          <div className="p-2 border-b border-slate-200 dark:border-dark-border text-center text-xs font-semibold text-slate-400">
            Sahifalar ({currentProject.pages.length})
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-2">
            {currentProject.pages.map((page, idx) => (
              <div
                key={page.id}
                onClick={() => setSelectedPageIndex(idx)}
                className={`relative rounded-lg overflow-hidden border-2 cursor-pointer transition-all ${
                  selectedPageIndex === idx
                    ? 'border-brand-500 shadow-glow scale-[1.02]'
                    : 'border-transparent hover:border-slate-300 dark:hover:border-dark-border opacity-70 hover:opacity-100'
                }`}
              >
                <img
                  src={page.previewUrl}
                  alt={`Sahifa #${idx + 1}`}
                  className="w-full h-24 md:h-36 object-cover"
                />
                <div className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/70 text-[10px] text-white font-mono">
                  {idx + 1}
                </div>
                {page.cleanImageUrl && (
                  <div className="absolute top-1 left-1 w-2.5 h-2.5 rounded-full bg-emerald-500 shadow" title="Tarjima qilingan" />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* CENTER: CANVAS WORKSPACE */}
        <div
          className="flex-1 overflow-auto flex items-center justify-center p-8 bg-slate-200/60 dark:bg-[#07080d]"
          onMouseMove={onCanvasMouseMove}
          onMouseUp={onCanvasMouseUp}
        >
          {currentPage ? (
            <div
              ref={canvasContainerRef}
              className="relative shadow-2xl transition-transform origin-center"
              style={{
                width: `${(currentPage.width || 800) * zoom}px`,
                height: `${(currentPage.height || 1200) * zoom}px`,
              }}
              onClick={() => setSelectedBlockId(null)}
            >
              {/* Manga Background Image */}
              <img
                src={displayedImageUrl}
                alt="Manga sahifasi"
                className="w-full h-full object-contain pointer-events-none rounded-lg"
              />

              {/* OVERLAY TEXT BLOCKS (Speech bubbles) */}
              {!showOriginal &&
                currentPage.blocks.map((block) => {
                  const isSelected = block.id === selectedBlockId;
                  const hasCustomBg = block.backgroundColor && block.backgroundColor !== 'transparent';
                  return (
                    <div
                      key={block.id}
                      onMouseDown={(e) => onBlockMouseDown(e, block)}
                      style={{
                        left: `${block.x * zoom}px`,
                        top: `${block.y * zoom}px`,
                        width: `${block.width * zoom}px`,
                        height: `${block.height * zoom}px`,
                        fontSize: `${(block.fontSize || 15) * zoom}px`,
                        fontFamily: block.fontFamily || 'Comic Neue, sans-serif',
                        color: block.fontColor || '#111827',
                        textAlign: block.alignment || 'center',
                        fontWeight: block.bold ? 'bold' : 'normal',
                        fontStyle: block.italic ? 'italic' : 'normal',
                        backgroundColor: hasCustomBg ? block.backgroundColor : (isSelected ? 'rgba(99, 102, 241, 0.12)' : 'transparent'),
                      }}
                      className={`absolute rounded-xl p-1 cursor-move flex items-center justify-center select-none transition-all leading-tight ${
                        isSelected
                          ? 'ring-2 ring-brand-500 shadow-glow z-30'
                          : 'hover:ring-1 hover:ring-brand-400/50 z-10'
                      }`}
                    >
                      <span className="w-full text-center overflow-hidden pointer-events-none drop-shadow-[0_1px_2px_rgba(255,255,255,0.85)]">
                        {block.translatedText}
                      </span>

                      {/* Resize indicator when selected */}
                      {isSelected && (
                        <div className="absolute -bottom-1 -right-1 w-3 h-3 bg-brand-500 rounded-full border border-white" />
                      )}
                    </div>
                  );
                })}
            </div>
          ) : (
            <div className="text-slate-400 text-sm">Sahifa tanlanmagan</div>
          )}
        </div>

        {/* RIGHT SIDEBAR: TEXT BLOCK INSPECTOR */}
        <div className="w-72 md:w-80 bg-white dark:bg-dark-card border-l border-slate-200 dark:border-dark-border p-4 flex flex-col shrink-0 overflow-y-auto space-y-6">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-dark-border pb-3">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-brand-500" />
              <span>Matn Sozlamalari</span>
            </h3>
            <button
              onClick={handleAddNewBlock}
              className="p-1.5 rounded-lg bg-brand-500/10 text-brand-500 hover:bg-brand-500 hover:text-white transition-colors"
              title="Yangi matn bloki qo'shish"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {selectedBlock ? (
            <div className="space-y-5 text-xs">
              {/* Target translation input */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-slate-500 dark:text-slate-400">
                    Tarjima matni
                  </label>
                  <button
                    onClick={handleRetranslate}
                    disabled={isRetranslating}
                    className="flex items-center gap-1 text-[11px] text-brand-500 hover:underline"
                  >
                    <RefreshCw className={`w-3 h-3 ${isRetranslating ? 'animate-spin' : ''}`} />
                    <span>Qayta tarjima</span>
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={selectedBlock.translatedText}
                  onChange={(e) =>
                    currentPage &&
                    updateTextBlock(currentPage.id, selectedBlock.id, {
                      translatedText: e.target.value,
                    })
                  }
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border focus:ring-2 focus:ring-brand-500 focus:outline-none text-xs"
                />
              </div>

              {/* Original detected text */}
              <div className="space-y-1.5">
                <label className="font-semibold text-slate-400">
                  Asl matn (OCR natijasi)
                </label>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-dark-bg/50 border border-slate-200 dark:border-dark-border text-slate-500 text-xs">
                  {selectedBlock.originalText || '(Matn aniqlanmadi)'}
                </div>
              </div>

              {/* Font Family */}
              <div className="space-y-1.5">
                <label className="font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Type className="w-3.5 h-3.5" />
                  <span>Shrift turi</span>
                </label>
                <select
                  value={selectedBlock.fontFamily}
                  onChange={(e) =>
                    currentPage &&
                    updateTextBlock(currentPage.id, selectedBlock.id, {
                      fontFamily: e.target.value,
                    })
                  }
                  className="w-full p-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-xs"
                >
                  <option value="Comic Neue, sans-serif">Comic Neue (Manga tavsiya)</option>
                  <option value="Bangers, cursive">Bangers (Qichqiriq/Harakat)</option>
                  <option value="Inter, sans-serif">Inter (Oddiy & Zamonaviy)</option>
                  <option value="Arial, sans-serif">Arial</option>
                </select>
              </div>

              {/* Font Size slider */}
              <div className="space-y-1.5">
                <div className="flex justify-between font-semibold text-slate-500">
                  <span>Shrift o'lchami</span>
                  <span>{selectedBlock.fontSize}px</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={40}
                  value={selectedBlock.fontSize}
                  onChange={(e) =>
                    currentPage &&
                    updateTextBlock(currentPage.id, selectedBlock.id, {
                      fontSize: Number(e.target.value),
                    })
                  }
                  className="w-full accent-brand-500"
                />
              </div>

              {/* Alignment & Style buttons */}
              <div className="flex items-center justify-between gap-2 pt-2">
                <div className="flex items-center gap-1 bg-slate-100 dark:bg-dark-bg p-1 rounded-xl">
                  <button
                    onClick={() =>
                      currentPage &&
                      updateTextBlock(currentPage.id, selectedBlock.id, { alignment: 'left' })
                    }
                    className={`p-1.5 rounded-lg ${
                      selectedBlock.alignment === 'left' ? 'bg-white dark:bg-dark-card shadow-sm' : ''
                    }`}
                  >
                    <AlignLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() =>
                      currentPage &&
                      updateTextBlock(currentPage.id, selectedBlock.id, { alignment: 'center' })
                    }
                    className={`p-1.5 rounded-lg ${
                      selectedBlock.alignment === 'center' ? 'bg-white dark:bg-dark-card shadow-sm' : ''
                    }`}
                  >
                    <AlignCenter className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() =>
                      currentPage &&
                      updateTextBlock(currentPage.id, selectedBlock.id, { alignment: 'right' })
                    }
                    className={`p-1.5 rounded-lg ${
                      selectedBlock.alignment === 'right' ? 'bg-white dark:bg-dark-card shadow-sm' : ''
                    }`}
                  >
                    <AlignRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-1 bg-slate-100 dark:bg-dark-bg p-1 rounded-xl">
                  <button
                    onClick={() =>
                      currentPage &&
                      updateTextBlock(currentPage.id, selectedBlock.id, { bold: !selectedBlock.bold })
                    }
                    className={`p-1.5 rounded-lg ${
                      selectedBlock.bold ? 'bg-white dark:bg-dark-card text-brand-500' : ''
                    }`}
                  >
                    <Bold className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() =>
                      currentPage &&
                      updateTextBlock(currentPage.id, selectedBlock.id, { italic: !selectedBlock.italic })
                    }
                    className={`p-1.5 rounded-lg ${
                      selectedBlock.italic ? 'bg-white dark:bg-dark-card text-brand-500' : ''
                    }`}
                  >
                    <Italic className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Color picker */}
              <div className="flex items-center justify-between pt-2">
                <span className="font-semibold text-slate-500">Matn rangi:</span>
                <input
                  type="color"
                  value={selectedBlock.fontColor || '#000000'}
                  onChange={(e) =>
                    currentPage &&
                    updateTextBlock(currentPage.id, selectedBlock.id, {
                      fontColor: e.target.value,
                    })
                  }
                  className="w-8 h-8 rounded-lg cursor-pointer bg-transparent border-0"
                />
              </div>

              {/* Delete block button */}
              <button
                onClick={() => currentPage && removeTextBlock(currentPage.id, selectedBlock.id)}
                className="w-full flex items-center justify-center gap-2 py-2 rounded-xl text-rose-500 bg-rose-500/10 hover:bg-rose-500 hover:text-white transition-colors font-semibold"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Blokni o'chirish</span>
              </button>
            </div>
          ) : (
            <div className="text-center py-12 text-slate-400 space-y-2">
              <p>Tahrirlash uchun sahifadagi matn bloklaridan birini bosing</p>
              <button
                onClick={handleAddNewBlock}
                className="inline-flex items-center gap-1.5 text-xs text-brand-500 font-semibold hover:underline"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Yoki yangi matn bloki qo'shing</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* PDF EXPORT MODAL */}
      {showPdfModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-dark-card max-w-md w-full rounded-2xl p-6 border border-slate-200 dark:border-dark-border space-y-5 shadow-2xl">
            <h3 className="text-lg font-bold flex items-center gap-2">
              <Download className="w-5 h-5 text-brand-500" />
              <span>Yangi PDF Kitob Sifatida Yuklab Olish</span>
            </h3>

            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Barcha {currentProject.pages.length} ta sahifadagi tozalangan fon va yangi tarjima matnlari speech bubble ichiga joylangan holda bitta to'liq PDF qilib beriladi.
            </p>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-500">Sifat darajasini tanlang:</label>
              <div className="grid grid-cols-3 gap-2">
                {(['low', 'medium', 'high'] as const).map((q) => (
                  <button
                    key={q}
                    onClick={() => setPdfQuality(q)}
                    className={`py-2 text-xs font-semibold rounded-xl border transition-all ${
                      pdfQuality === q
                        ? 'border-brand-500 bg-brand-500/10 text-brand-500'
                        : 'border-slate-200 dark:border-dark-border text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {q === 'low' ? 'Past (Kichik)' : q === 'medium' ? "O'rta" : 'Yuqori (HD)'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-dark-border">
              <button
                onClick={() => setShowPdfModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-dark-hover"
              >
                Bekor qilish
              </button>

              <button
                onClick={handleExportPdf}
                disabled={isExportingPdf}
                className="px-5 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold shadow-glow flex items-center gap-1.5 disabled:opacity-50"
              >
                {isExportingPdf && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>{isExportingPdf ? 'PDF yig\'ilmoqda...' : 'PDF Yuklab olish'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
