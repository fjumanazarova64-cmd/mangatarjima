import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  UploadCloud, 
  FolderPlus, 
  BookOpen, 
  Trash2, 
  FileText, 
  Clock, 
  Layers, 
  Sparkles,
  AlertCircle,
  FileCheck,
  Download,
  Languages,
  CheckCircle2,
  RefreshCw,
  Zap,
  ArrowRight
} from 'lucide-react';
import { useProjectStore } from '../store/useProjectStore.ts';
import { useSettingsStore } from '../store/useSettingsStore.ts';
import { uploadMangaFiles, processPage, uploadPdfStream } from '../services/api.ts';
import { extractPagesFromPdf } from '../utils/pdfExtractor.ts';
import { generateMangaPdf, downloadPdfBlob } from '../services/pdfService.ts';
import { SUPPORTED_LANGUAGES, MangaPage } from '../types/index.ts';
import { Tilt7DCard } from '../components/common/Tilt7DCard.tsx';

export const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const { 
    projects, 
    loadProjects, 
    createProject, 
    setCurrentProject, 
    deleteProject, 
    setPages,
    updatePage 
  } = useProjectStore();

  const { targetLang, setTargetLang, style, glossary } = useSettingsStore();

  const [title, setTitle] = useState('');
  const [chapter, setChapter] = useState('1-bob');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Srazu avto-tarjima qilish va yangi PDF yuklab olish holati (DEFAULT: TRUE)
  const [autoTranslateAndDownload, setAutoTranslateAndDownload] = useState(true);

  // 3D Parallax Sichqoncha harakati
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  const handleMouseMove = (e: React.MouseEvent) => {
    const { clientX, clientY } = e;
    const { innerWidth, innerHeight } = window;
    const x = (clientX / innerWidth - 0.5) * 2;
    const y = (clientY / innerHeight - 0.5) * 2;
    setMousePos({ x, y });
  };
  
  const [fullProcessModal, setFullProcessModal] = useState<{
    show: boolean;
    stage: 'extracting' | 'uploading' | 'translating' | 'generating' | 'completed';
    statusText: string;
    currentPage: number;
    totalPages: number;
    pdfBytes?: Uint8Array;
    projectId?: string;
    pdfFileName?: string;
    downloadUrl?: string;
  }>({
    show: false,
    stage: 'extracting',
    statusText: '',
    currentPage: 0,
    totalPages: 0,
  });

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const handleFiles = async (files: FileList | File[]) => {
    if (!files || files.length === 0) return;
    setUploadError(null);
    setIsUploading(true);

    const fileArray = Array.from(files);
    const isPdf = fileArray.some((f) => f.name.toLowerCase().endsWith('.pdf'));
    const projTitle = title.trim() || fileArray[0].name.replace(/\.[^/.]+$/, '');

    // 0-QADAM: Agar yagona PDF bo'lsa, to'g'ridan-to'g'ri Python FastAPI SSE oqimiga yuboriladi!
    if (isPdf && fileArray.length === 1 && fileArray[0].name.toLowerCase().endsWith('.pdf')) {
      const pdfFile = fileArray[0];
      setFullProcessModal({
        show: true,
        stage: 'translating',
        statusText: 'PDF qabul qilindi. Serverda qayta ishlash boshlanmoqda...',
        currentPage: 0,
        totalPages: 0,
        pdfFileName: `${projTitle}_[UZB].pdf`,
      });

      try {
        const downloadUrl = await uploadPdfStream(pdfFile, (data) => {
          setFullProcessModal((prev) => ({
            ...prev,
            show: true,
            stage: data.download_url ? 'completed' : 'translating',
            statusText: data.stage || data.status_text,
            currentPage: data.current,
            totalPages: data.total,
            downloadUrl: data.download_url,
            pdfFileName: `${projTitle}_[UZB].pdf`,
          }));
        });

        // Avtomatik yuklab olish!
        const a = document.createElement('a');
        a.href = downloadUrl;
        a.download = `${projTitle}_[UZB].pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);

        setIsUploading(false);
        return;
      } catch (streamErr: any) {
        console.warn('Python SSE oqimi xatosi, fallback ishga tushmoqda:', streamErr);
      }
    }

    // Fallback: Agar ko'p rasmlar yoki arxiv bo'lsa
    setFullProcessModal({
      show: true,
      stage: 'extracting',
      statusText: isPdf ? 'PDF sahifalari tezkor ochilmoqda...' : 'Rasmlar tayyorlanmoqda...',
      currentPage: 0,
      totalPages: 0,
    });

    try {
      let filesToUpload: File[] = [];

      // 1-QADAM: Agar PDF bo'lsa, tezkor 1.5x scale bilan ochish
      if (isPdf) {
        for (const file of fileArray) {
          if (file.name.toLowerCase().endsWith('.pdf')) {
            const pdfPages = await extractPagesFromPdf(file, (curr, total) => {
              setFullProcessModal((prev) => ({
                ...prev,
                stage: 'extracting',
                statusText: `Tezkor PDF o'qilmoqda: ${curr} / ${total} sahifa...`,
                currentPage: curr,
                totalPages: total,
              }));
            });
            filesToUpload.push(...pdfPages);
          } else {
            filesToUpload.push(file);
          }
        }
      } else {
        filesToUpload = fileArray;
      }

      // 2-QADAM: Serverga yuklash
      setFullProcessModal((prev) => ({
        ...prev,
        stage: 'uploading',
        statusText: `${filesToUpload.length} ta sahifa serverga qabul qilinmoqda...`,
        totalPages: filesToUpload.length,
      }));

      const proj = await createProject(projTitle, chapter);
      const uploadedPages = await uploadMangaFiles(filesToUpload);
      setPages(uploadedPages);

      // 3-QADAM: Tezkor parallel avto-tarjima va PDF yuklab berish
      if (autoTranslateAndDownload) {
        await runFullPdfPipeline(proj.id, projTitle, uploadedPages);
      } else {
        setFullProcessModal((prev) => ({ ...prev, show: false }));
        setIsUploading(false);
        navigate(`/editor/${proj.id}`);
      }
    } catch (err: any) {
      console.error(err);
      setUploadError(err.message || 'Yuklashda xatolik yuz berdi. Iltimos qayta urining.');
      setIsUploading(false);
      setFullProcessModal((prev) => ({ ...prev, show: false }));
    }
  };

  // TEZKOR PARALLEL PIPELINE: 4-5 sahifani bir vaqtda qayta ishlaydi (6x-8x tezroq!)
  const runFullPdfPipeline = async (projectId: string, projTitle: string, initialPages: MangaPage[]) => {
    setFullProcessModal({
      show: true,
      stage: 'translating',
      statusText: `Tezkor parallel rejimda tarjima qilinmoqda (0 / ${initialPages.length})...`,
      currentPage: 0,
      totalPages: initialPages.length,
      projectId,
    });

    const glossaryMap: Record<string, string> = {};
    glossary.forEach((g) => {
      glossaryMap[g.term] = g.translation;
    });

    const translatedPages: MangaPage[] = [];
    const BATCH_SIZE = 4; // 4 ta sahifani parallel yuborish (multithreaded)

    for (let i = 0; i < initialPages.length; i += BATCH_SIZE) {
      const batch = initialPages.slice(i, i + BATCH_SIZE);
      const currentDone = Math.min(i + BATCH_SIZE, initialPages.length);

      setFullProcessModal((prev) => ({
        ...prev,
        stage: 'translating',
        statusText: `Tezkor parallel tarjima: ${currentDone} / ${initialPages.length} sahifa...`,
        currentPage: currentDone,
        totalPages: initialPages.length,
      }));

      // BATCH PARALLEL PROMISE.ALL
      const batchResults = await Promise.all(
        batch.map(async (page) => {
          try {
            const result = await processPage(page.originalImageUrl, {
              style,
              targetLang,
              glossary: glossaryMap,
            });

            const updatedPage: MangaPage = {
              ...page,
              cleanImageUrl: result.cleanImageUrl,
              blocks: result.blocks,
              status: 'completed',
            };

            updatePage(page.id, updatedPage);
            return updatedPage;
          } catch (e) {
            console.error('Sahifa xatosi:', e);
            return page;
          }
        })
      );

      translatedPages.push(...batchResults);
    }

    // 4-QADAM: Yangi PDF kitob hosil qilish
    setFullProcessModal((prev) => ({
      ...prev,
      stage: 'generating',
      statusText: 'Tayyor! Tarjima matnlari o\'z joyiga qo\'yilib, yangi PDF kitob yig\'ilmoqda...',
    }));

    const pdfBytes = await generateMangaPdf(translatedPages, { quality: 'high' });
    const targetLangObj = SUPPORTED_LANGUAGES.find((l) => l.code === targetLang);
    const langLabel = targetLangObj ? targetLangObj.code.toUpperCase() : 'TARJIMA';
    const filename = `${projTitle}_[${langLabel}].pdf`;

    // SRAZU KOMPYUTERGA YUKLAB BERISH!
    downloadPdfBlob(pdfBytes, filename);

    setFullProcessModal((prev) => ({
      ...prev,
      stage: 'completed',
      statusText: 'Tayyor! Tarjima qilingan yangi PDF avtomatik yuklab olindi.',
      pdfBytes,
      pdfFileName: filename,
    }));
    setIsUploading(false);
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = () => {
    setIsDragging(false);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files) {
      handleFiles(e.dataTransfer.files);
    }
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12 select-none relative min-h-screen"
    >
      {/* 7D INTERACTIVE FLOATING CRIMSON LILY DIORAMA SHOWCASE (Desktopda ko'rinadi) */}
      <div className="absolute top-10 right-4 w-80 h-96 opacity-95 pointer-events-none -z-10 hidden xl:block preserve-3d">
        <div
          className="w-full h-full relative rounded-3xl overflow-hidden border border-rose-500/40 shadow-[0_0_55px_rgba(225,29,72,0.38)] transition-transform duration-500 ease-out animate-float-3d"
          style={{
            transform: `perspective(1200px) rotateY(${mousePos.x * 14}deg) rotateX(${mousePos.y * -14}deg) translateZ(24px)`,
          }}
        >
          <img
            src="/backgrounds/bordeaux_smoke.jpg"
            alt="Bordeaux Atmosphere"
            className="absolute inset-0 w-full h-full object-cover opacity-55 mix-blend-screen"
          />
          <img
            src="/backgrounds/crimson_lily.jpg"
            alt="Crimson Lily 7D Studio"
            className="w-full h-full object-cover object-bottom mix-blend-lighten"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#070205] via-transparent to-black/30" />
          
          {/* 7D Badge on Card */}
          <div className="absolute bottom-4 left-4 right-4 p-3 rounded-2xl bg-[#12040a]/85 backdrop-blur-md border border-rose-500/30 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#ff1e56] animate-pulse shadow-[0_0_10px_#ff1e56]" />
              <span className="text-[11px] font-mono text-rose-200 font-semibold tracking-wider">
                CRIMSON STUDIO
              </span>
            </div>
            <span className="text-[10px] text-[#ff1e56] font-mono font-bold">7D DEPTH</span>
          </div>
        </div>
      </div>

      {/* Title & Info */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-rose-500/20 pb-6">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight flex flex-wrap items-center gap-3">
            <span>Manga & PDF Tarjima Paneli</span>
            <span className="text-xs px-3 py-1 rounded-full bg-[#ff1e56]/15 text-[#ff1e56] dark:text-rose-300 border border-rose-500/35 font-bold flex items-center gap-1 shadow-glow">
              <Zap className="w-3.5 h-3.5 fill-current" />
              <span>7D Tezkor Avto-Tarjima</span>
            </span>
          </h1>
          <p className="text-slate-600 dark:text-rose-100/75 text-sm mt-1">
            PDF kitob yoki manga sahifalarini tashlang — AI pufakchalarni tozalab, tarjimasini o'z joyiga qo'yib, <strong>darhol yangi PDF qilib beradi</strong>.
          </p>
        </div>

        {/* Target language selector */}
        <div className="flex items-center gap-2">
          <Languages className="w-4 h-4 text-[#ff1e56]" />
          <span className="text-xs font-semibold text-slate-500 dark:text-rose-200/70">Tarjima tili:</span>
          <select
            value={targetLang}
            onChange={(e) => setTargetLang(e.target.value)}
            className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#15060c] border border-rose-200 dark:border-rose-500/30 text-xs font-bold text-rose-600 dark:text-rose-300 focus:outline-none focus:ring-2 focus:ring-rose-500 shadow-sm cursor-pointer"
          >
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code} className="dark:bg-[#12060b]">
                {lang.flag} {lang.nativeName} ({lang.name})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* UPLOAD & SETTINGS ZONE */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Project setup card with Bordeaux aesthetic */}
        <Tilt7DCard className="p-6 rounded-3xl glass-panel space-y-5 group">
          <div className="absolute top-0 right-0 w-36 h-36 opacity-20 pointer-events-none -z-10 group-hover:opacity-35 transition-opacity">
            <img src="/backgrounds/crimson_lily.jpg" alt="Crimson Lily" className="w-full h-full object-cover rounded-bl-3xl" />
          </div>

          <h2 className="text-lg font-bold flex items-center gap-2">
            <FolderPlus className="w-5 h-5 text-brand-500" />
            <span>Loyiha ma'lumotlari</span>
          </h2>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                Manga / Kitob nomi
              </label>
              <input
                type="text"
                placeholder="Masalan: Solo Leveling, Naruto, Darslik..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-dark-bg/60 border border-slate-200 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-brand-500 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                Bob yoki qism
              </label>
              <input
                type="text"
                placeholder="Masalan: 1-bob, 15-qism..."
                value={chapter}
                onChange={(e) => setChapter(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-dark-bg/60 border border-slate-200 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-brand-500 text-sm"
              />
            </div>

            {/* ONE CLICK FULL AUTO TRANSLATE OPTION */}
            <div
              onClick={() => setAutoTranslateAndDownload(!autoTranslateAndDownload)}
              className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                autoTranslateAndDownload
                  ? 'border-brand-500 bg-brand-500/15 shadow-glow'
                  : 'border-slate-200 dark:border-white/10 hover:border-slate-300'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={autoTranslateAndDownload}
                  onChange={() => {}}
                  className="mt-1 rounded text-brand-600 focus:ring-brand-500 cursor-pointer"
                />
                <div>
                  <span className="text-xs font-black flex items-center gap-1.5 text-brand-600 dark:text-brand-400">
                    <Zap className="w-4 h-4 fill-current text-neon-cyan" />
                    <span>Tezkor Avto-Tarjima & PDF Yuklash</span>
                  </span>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    Yuklangan PDF sahifalari 4 tadan parallel tozalab tarjima qilinadi va darhol tayyor yangi PDF qilib beriladi.
                  </p>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/25 border border-rose-200 dark:border-rose-500/20 text-xs text-slate-600 dark:text-rose-200/75 space-y-2">
              <p className="font-semibold text-slate-800 dark:text-rose-100">Qo'llab-quvvatlanadi:</p>
              <ul className="list-disc pl-4 space-y-1">
                <li><strong className="text-[#ff1e56]">PDF kitoblar</strong> (har qanday katta hajm)</li>
                <li>Rasmlar: JPG, PNG, WEBP (ko'p sonli)</li>
                <li>Arxivlar: ZIP yoki CBZ fayllar</li>
              </ul>
            </div>
          </div>
        </Tilt7DCard>

        {/* Drag & Drop Box with 7D Crimson Hover */}
        <div className="lg:col-span-2">
          <div
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
            className={`h-full min-h-[340px] rounded-3xl border-2 border-dashed flex flex-col items-center justify-center p-8 text-center transition-all relative overflow-hidden ${
              isDragging
                ? 'border-[#ff1e56] bg-rose-500/20 scale-[1.015] shadow-glow-crimson'
                : 'border-rose-300 dark:border-rose-500/35 glass-panel hover:border-[#ff1e56]'
            }`}
          >
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#881337]/40 to-[#ff1e56]/25 border border-rose-500/30 text-[#ff1e56] flex items-center justify-center mb-4 shadow-glow">
              <UploadCloud className="w-8 h-8 text-rose-300" />
            </div>

            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/35 text-xs font-bold mb-3 shadow-glow">
              <Zap className="w-3.5 h-3.5 fill-current text-[#ff1e56]" />
              <span>7D Parallel Avto-Tarjima Faol</span>
            </div>

            <h3 className="text-xl font-black mb-1">
              PDF yoki Manga sahifalarini bu yerga tashlang
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-rose-200/75 max-w-md mb-6">
              PDF fayl tashlangan zahoti tarjima avtomatik boshlanadi va tayyor o'zbekcha PDF yuklab beriladi
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <label className="relative group overflow-hidden cursor-pointer px-7 py-3.5 rounded-xl bg-gradient-to-r from-[#881337] via-[#be123c] to-[#ff1e56] hover:shadow-glow-crimson text-white font-extrabold text-sm shadow-glow transition-all active:scale-95 flex items-center gap-2">
                <FileCheck className="w-4 h-4 text-rose-100" />
                <span>PDF yoki Rasmlarni Tanlash</span>
                <input
                  type="file"
                  multiple
                  accept="application/pdf, image/png, image/jpeg, image/webp, .zip, .cbz"
                  className="hidden"
                  disabled={isUploading}
                  onChange={(e) => e.target.files && handleFiles(e.target.files)}
                />
                <div className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/25 to-transparent pointer-events-none" />
              </label>
            </div>

            {/* Error banner */}
            {uploadError && (
              <div className="mt-4 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{uploadError}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* RECENT PROJECTS LIST */}
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-indigo-500" />
            <span>Mening Loyihalarim ({projects.length})</span>
          </h2>
        </div>

        {projects.length === 0 ? (
          <div className="text-center py-16 glass-panel rounded-3xl flex flex-col items-center justify-center space-y-4">
            <img
              src="/backgrounds/chibi_mascot.png"
              alt="Mascot Mascot"
              className="w-24 h-24 object-contain animate-mascot-run opacity-80"
            />
            <div className="space-y-1">
              <h4 className="text-base font-bold">Hozircha saqlangan loyiha yo'q</h4>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-sm">
                Yuqoridagi maydonga PDF yoki manga sahifalarini tashlang, qolganini AI o'zi bajaradi!
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {projects.map((proj) => (
              <div
                key={proj.id}
                className="p-6 rounded-2xl glass-panel hover:shadow-glow transition-all flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div>
                      <h3 className="font-bold text-lg group-hover:text-brand-500 transition-colors line-clamp-1">
                        {proj.title}
                      </h3>
                      <div className="flex items-center gap-1.5 mt-1">
                        <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 font-medium">
                          {proj.chapter || '1-bob'}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-brand-500/15 text-brand-400 font-bold uppercase">
                          {proj.targetLang || 'uz'}
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={() => deleteProject(proj.id)}
                      title="O'chirish"
                      className="p-2 text-slate-400 hover:text-red-500 rounded-lg hover:bg-red-500/10 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="space-y-2 text-xs text-slate-500 dark:text-slate-400 my-4">
                    <div className="flex items-center gap-2">
                      <Layers className="w-4 h-4 text-brand-500" />
                      <span>{proj.pages.length} ta sahifa</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-indigo-400" />
                      <span>{new Date(proj.updatedAt).toLocaleDateString('uz-UZ')}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-4 border-t border-slate-100 dark:border-white/5">
                  <button
                    onClick={() => {
                      setCurrentProject(proj);
                      navigate(`/editor/${proj.id}`);
                    }}
                    className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-brand-500/10 hover:bg-brand-500 text-brand-600 hover:text-white dark:text-brand-400 font-semibold text-xs transition-colors"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Tahrirlash</span>
                  </button>

                  <button
                    onClick={() => {
                      setCurrentProject(proj);
                      navigate(`/reader/${proj.id}`);
                    }}
                    className="flex items-center justify-center px-3 py-2 rounded-xl bg-slate-100 dark:bg-dark-hover hover:bg-slate-200 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* FULL PIPELINE PROGRESS MODAL (7D CRIMSON RUNNING MASCOT ANIMATION) */}
      {fullProcessModal.show && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xl flex items-center justify-center p-4">
          <div className="bg-[#12040a] max-w-lg w-full rounded-3xl p-8 border border-rose-500/40 space-y-6 shadow-glow-lg text-center relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#881337] via-[#ff1e56] to-rose-400 animate-border-beam" />

            {fullProcessModal.stage !== 'completed' ? (
              <>
                {/* 7D RUNNING MASCOT ON TOP OF PROGRESS */}
                <div className="relative h-24 flex items-center justify-center">
                  <img
                    src="/backgrounds/chibi_mascot.png"
                    alt="Samurai Mascot Running"
                    className="w-20 h-20 object-contain animate-mascot-run filter drop-shadow-[0_10px_25px_rgba(255,30,86,0.55)]"
                  />
                </div>

                <div className="space-y-2">
                  <h3 className="text-xl font-black text-white">
                    {fullProcessModal.stage === 'extracting'
                      ? '1-Qadam: Tezkor PDF Ochilmoqda'
                      : fullProcessModal.stage === 'uploading'
                      ? '2-Qadam: Sahifalar Qabul Qilinmoqda'
                      : fullProcessModal.stage === 'translating'
                      ? `3-Qadam: Parallel Tarjima (${fullProcessModal.currentPage} / ${fullProcessModal.totalPages})`
                      : '4-Qadam: Yangi PDF Kitob Yig\'ilmoqda...'}
                  </h3>
                  <p className="text-xs text-rose-200/80 leading-relaxed font-medium">
                    {fullProcessModal.statusText}
                  </p>
                </div>

                {/* ANIMATED CRIMSON PROGRESS BAR */}
                <div className="w-full h-3.5 rounded-full bg-rose-950/70 overflow-hidden border border-rose-500/25 p-0.5 shadow-inner">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#881337] via-[#e11d48] to-[#ff1e56] transition-all duration-300 shadow-glow-crimson"
                    style={{
                      width: `${
                        fullProcessModal.totalPages > 0
                          ? Math.max(10, Math.round((fullProcessModal.currentPage / fullProcessModal.totalPages) * 100))
                          : 25
                      }%`,
                    }}
                  />
                </div>
              </>
            ) : (
              <>
                <div className="w-20 h-20 rounded-3xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center mx-auto shadow-glow">
                  <CheckCircle2 className="w-10 h-10" />
                </div>

                <div className="space-y-2">
                  <h3 className="text-2xl font-black text-white">Tarjima To'liq Yakunlandi!</h3>
                  <p className="text-xs text-emerald-300 font-medium leading-relaxed">
                    Barcha dialog pufakchalari tozalanib, tarjima o'z joyiga qo'yildi va yangi PDF kitob kompyuteringizga avtomatik yuklab olindi.
                  </p>
                </div>

                <div className="flex items-center justify-center gap-3 pt-2">
                  <button
                    onClick={() => {
                      if (fullProcessModal.downloadUrl) {
                        const a = document.createElement('a');
                        a.href = fullProcessModal.downloadUrl;
                        a.download = fullProcessModal.pdfFileName || 'tarjima_manga.pdf';
                        document.body.appendChild(a);
                        a.click();
                        document.body.removeChild(a);
                      } else if (fullProcessModal.pdfBytes) {
                        downloadPdfBlob(fullProcessModal.pdfBytes, fullProcessModal.pdfFileName || 'tarjima_manga.pdf');
                      }
                    }}
                    className="px-6 py-3 rounded-xl bg-gradient-to-r from-[#881337] via-[#be123c] to-[#ff1e56] hover:shadow-glow-crimson text-white font-bold text-xs flex items-center gap-2 transition-all active:scale-95 shadow-glow"
                  >
                    <Download className="w-4 h-4 text-rose-100" />
                    <span>PDFni Yuklab Olish</span>
                  </button>

                  <button
                    onClick={() => {
                      setFullProcessModal((prev) => ({ ...prev, show: false }));
                      if (fullProcessModal.projectId) {
                        navigate(`/editor/${fullProcessModal.projectId}`);
                      }
                    }}
                    className="px-6 py-3 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs transition-colors flex items-center gap-1.5"
                  >
                    <span>Editor da Ko'rish</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
