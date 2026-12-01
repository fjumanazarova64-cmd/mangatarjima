import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { 
  ChevronLeft, 
  ChevronRight, 
  Maximize, 
  Minimize, 
  Sliders, 
  ArrowLeft, 
  BookOpen, 
  ListFilter 
} from 'lucide-react';
import { useProjectStore } from '../store/useProjectStore.ts';

export const Reader: React.FC = () => {
  const { projectId } = useParams();
  const { currentProject } = useProjectStore();

  const [currentIndex, setCurrentIndex] = useState(0);
  const [viewMode, setViewMode] = useState<'single' | 'webtoon'>('single');
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (viewMode === 'single') {
        if (e.key === 'ArrowRight' || e.key === ' ') {
          setCurrentIndex((prev) => Math.min(prev + 1, (currentProject?.pages.length || 1) - 1));
        } else if (e.key === 'ArrowLeft') {
          setCurrentIndex((prev) => Math.max(prev - 1, 0));
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [viewMode, currentProject]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => setIsFullscreen(true));
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false));
    }
  };

  if (!currentProject || currentProject.pages.length === 0) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-center">
        <h2 className="text-xl font-bold mb-2">O'qish uchun manga sahifalari topilmadi</h2>
        <Link to="/app" className="text-sm text-brand-500 font-semibold hover:underline">
          Boshqaruv paneliga qaytish
        </Link>
      </div>
    );
  }

  const currentPage = currentProject.pages[currentIndex];

  return (
    <div className="min-h-screen bg-black text-white flex flex-col">
      {/* HEADER CONTROLS */}
      <div className="h-14 bg-neutral-900/90 border-b border-neutral-800 px-4 flex items-center justify-between sticky top-0 z-30 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <Link
            to={`/editor/${currentProject.id}`}
            className="p-2 rounded-lg hover:bg-neutral-800 text-neutral-400 hover:text-white transition-colors"
            title="Tahrirlash oynasiga qaytish"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-sm font-bold flex items-center gap-2">
              <span>{currentProject.title}</span>
              <span className="text-xs px-2 py-0.5 rounded bg-brand-600/30 text-brand-400 border border-brand-500/30 font-medium">
                {currentProject.chapter}
              </span>
            </h1>
          </div>
        </div>

        {/* View Mode & Page Selector */}
        <div className="flex items-center gap-3">
          {/* Mode Switcher */}
          <div className="flex items-center bg-neutral-800 p-1 rounded-xl text-xs font-semibold">
            <button
              onClick={() => setViewMode('single')}
              className={`px-3 py-1 rounded-lg transition-colors ${
                viewMode === 'single' ? 'bg-brand-600 text-white' : 'text-neutral-400 hover:text-white'
              }`}
            >
              Sahifama-sahifa
            </button>
            <button
              onClick={() => setViewMode('webtoon')}
              className={`px-3 py-1 rounded-lg transition-colors ${
                viewMode === 'webtoon' ? 'bg-brand-600 text-white' : 'text-neutral-400 hover:text-white'
              }`}
            >
              Vertikal (Webtoon)
            </button>
          </div>

          {viewMode === 'single' && (
            <span className="text-xs font-mono text-neutral-400">
              {currentIndex + 1} / {currentProject.pages.length}
            </span>
          )}

          <button
            onClick={toggleFullscreen}
            className="p-2 rounded-lg hover:bg-neutral-800 text-neutral-400 hover:text-white"
            title="To'liq ekran"
          >
            {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* READING VIEW */}
      <div className="flex-1 flex items-center justify-center relative p-4">
        {viewMode === 'single' ? (
          /* Single Page View */
          <div className="relative max-w-4xl mx-auto flex items-center justify-center">
            {/* Left page button */}
            <button
              onClick={() => setCurrentIndex((prev) => Math.max(prev - 1, 0))}
              disabled={currentIndex === 0}
              className="absolute left-2 z-20 p-3 rounded-full bg-black/60 hover:bg-brand-600 text-white disabled:opacity-20 transition-all shadow-xl"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>

            {/* Current Manga Page with Cleaned/Inpainted Image & Translated Overlays */}
            <div className="relative shadow-2xl rounded-lg overflow-hidden max-h-[85vh]">
              <img
                src={currentPage.cleanImageUrl || currentPage.originalImageUrl}
                alt={`Sahifa #${currentPage.pageNumber}`}
                className="max-h-[85vh] w-auto object-contain block mx-auto"
              />

              {/* Render translated bubbles */}
              {currentPage.blocks.map((block) => {
                const hasCustomBg = block.backgroundColor && block.backgroundColor !== 'transparent';
                return (
                  <div
                    key={block.id}
                    style={{
                      left: `${block.x}px`,
                      top: `${block.y}px`,
                      width: `${block.width}px`,
                      height: `${block.height}px`,
                      fontSize: `${block.fontSize || 15}px`,
                      fontFamily: block.fontFamily || 'Comic Neue, sans-serif',
                      color: block.fontColor || '#111827',
                      textAlign: block.alignment || 'center',
                      fontWeight: block.bold ? 'bold' : 'normal',
                      backgroundColor: hasCustomBg ? block.backgroundColor : 'transparent',
                    }}
                    className="absolute rounded-xl p-1 select-none leading-tight flex items-center justify-center text-center"
                  >
                    <span className="w-full drop-shadow-[0_1px_2px_rgba(255,255,255,0.85)]">
                      {block.translatedText}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Right page button */}
            <button
              onClick={() => setCurrentIndex((prev) => Math.min(prev + 1, currentProject.pages.length - 1))}
              disabled={currentIndex === currentProject.pages.length - 1}
              className="absolute right-2 z-20 p-3 rounded-full bg-black/60 hover:bg-brand-600 text-white disabled:opacity-20 transition-all shadow-xl"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </div>
        ) : (
          /* Webtoon Continuous Scroll View */
          <div className="max-w-2xl mx-auto space-y-2 py-4">
            {currentProject.pages.map((page, idx) => (
              <div key={page.id} className="relative shadow-lg rounded overflow-hidden">
                <img
                  src={page.cleanImageUrl || page.originalImageUrl}
                  alt={`Sahifa #${idx + 1}`}
                  className="w-full h-auto block"
                />

                {page.blocks.map((block) => (
                  <div
                    key={block.id}
                    style={{
                      left: `${block.x}px`,
                      top: `${block.y}px`,
                      width: `${block.width}px`,
                      fontSize: `${block.fontSize || 16}px`,
                      fontFamily: block.fontFamily || 'Comic Neue, sans-serif',
                      color: block.fontColor || '#000000',
                      textAlign: block.alignment || 'center',
                      fontWeight: block.bold ? 'bold' : 'normal',
                      backgroundColor: block.backgroundColor || 'rgba(255, 255, 255, 0.95)',
                    }}
                    className="absolute rounded-xl p-2 select-none shadow leading-snug"
                  >
                    {block.translatedText}
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
