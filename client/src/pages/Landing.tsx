import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  UploadCloud, 
  Languages, 
  FileText, 
  Zap, 
  Layers, 
  SlidersHorizontal, 
  ArrowRight, 
  CheckCircle2, 
  HelpCircle,
  FileCheck,
  Flame
} from 'lucide-react';
import { Tilt7DCard } from '../components/common/Tilt7DCard.tsx';

export const Landing: React.FC = () => {
  const steps = [
    {
      num: '01',
      title: 'Manga yoki PDF yuklang',
      desc: 'PDF kitob, ko\'p rasm (JPG, PNG, WEBP) yoki butun bob joylashgan ZIP arxivni shunchaki drag & drop qiling.',
      icon: UploadCloud,
      badge: '0-Bosqichli Oqim',
    },
    {
      num: '02',
      title: 'AI tozalaydi va tarjima qiladi',
      desc: 'Text-First OCR pufakchalarni topadi, eski matnni fondan silliq o\'chiradi va kontekst bilan o\'zbek tiliga o\'giradi.',
      icon: Languages,
      badge: 'No-Box Inpainting',
    },
    {
      num: '03',
      title: 'Yangi PDF kitobni oling',
      desc: 'Matnlar pufakcha markaziga rangiga mos joylashtirilgan holda tayyor PDF avtomatik yuklab beriladi.',
      icon: FileText,
      badge: 'Ultra HD PDF',
    },
  ];

  const features = [
    {
      title: 'PDF Kitob va Boblarni O\'qish',
      desc: 'PDF formatdagi komikslarni bitta yuklashda barcha sahifalarini ajratib, tarjima qilib beradi.',
      icon: FileCheck,
      gradient: 'from-rose-600/25 to-[#881337]/30',
      accent: 'text-rose-400',
    },
    {
      title: 'Aqlli Fonni Tozalash (No-Box)',
      desc: 'Eski chet tilidagi matnlar pufakcha chiziqlari va rangli gradientlarga zarar bermasdan toza o\'chiriladi.',
      icon: Layers,
      gradient: 'from-[#ff1e56]/25 to-[#9f1239]/30',
      accent: 'text-[#ff1e56]',
    },
    {
      title: 'Har Qanday Tildan O\'zbekchaga',
      desc: 'Yaponcha, koreyscha, xitoycha, inglizcha, ruscha va boshqa barcha tillardagi mangalar tabiiy o\'zbek tiliga.',
      icon: Languages,
      gradient: 'from-red-600/25 to-rose-900/30',
      accent: 'text-rose-300',
    },
    {
      title: 'Rang va Shrift Uyg\'unligi',
      desc: 'Binary Search orqali pufakchaga ideal sig\'adigan shrift hajmi va asl rasmga mos kontrastli rang tanlanadi.',
      icon: SlidersHorizontal,
      gradient: 'from-amber-500/20 to-[#881337]/35',
      accent: 'text-amber-400',
    },
  ];

  const faqs = [
    {
      q: 'PDF formatdagi katta mangalarni ham yuklasa bo\'ladimi?',
      a: 'Ha! MangaUz PDF fayllarni avtomatik o\'qib, har bir sahifasini yuqori sifatda ajratadi va tarjimadan so\'ng yana bitta yangi PDF qilib yig\'ib beradi.',
    },
    {
      q: 'Pufakcha ichidagi eski matn qanday tozalangan?',
      a: 'OpenCV Telea asosidagi No-Box Inpainting faqat matn chiziqlarini niqoblab o\'chiradi, pufakcha qirralari va yulduzli chizmalar asl holida saqlanadi.',
    },
    {
      q: 'Tarjimani o\'zim o\'zgartirsam bo\'ladimi?',
      a: 'Albatta! Editor oynasida har bir dialog ustiga bosib, matnni qo\'lda tuzatishingiz yoki qayta tarjima tugmasini bosishingiz mumkin.',
    },
    {
      q: 'Qaysi tillar qo\'llab-quvvatlanadi?',
      a: 'Yaponcha, koreyscha, xitoycha, inglizcha, ruscha va boshqa jahon tillaridagi matnlar o\'zbekcha (lotin alifbosi) va 20+ tillarga tarjima qilinadi.',
    },
  ];

  return (
    <div className="relative overflow-hidden space-y-28 py-10 select-none">
      {/* HERO SECTION WITH 7D LAYERED CRIMSON DEPTH */}
      <section className="relative pt-8 pb-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10 space-y-8">
          {/* Status Badge with Mascot */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-3 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#881337]/40 via-[#be123c]/30 to-[#ff1e56]/25 border border-rose-500/40 backdrop-blur-xl text-xs sm:text-sm font-bold text-white shadow-glow"
          >
            <img
              src="/backgrounds/chibi_mascot.png"
              alt="Manga Mascot"
              className="w-6 h-6 object-contain animate-mascot-run"
            />
            <span className="bg-gradient-to-r from-rose-100 via-white to-rose-300 bg-clip-text text-transparent">
              7D Crimson Engine • Har Qanday Tildan O'zbekchaga
            </span>
            <Flame className="w-4 h-4 text-[#ff1e56] fill-[#ff1e56] animate-pulse" />
          </motion.div>

          {/* Main Title */}
          <motion.h1
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.1 }}
            className="text-4xl sm:text-6xl lg:text-7xl font-black tracking-tight max-w-5xl mx-auto leading-[1.08]"
          >
            Manga sahifalari va PDF kitoblarni{' '}
            <span className="bg-gradient-to-r from-[#ff1e56] via-rose-400 to-[#fda4af] bg-clip-text text-transparent drop-shadow-[0_0_25px_rgba(255,30,86,0.45)]">
              ideal sifatda tarjima qiling
            </span>
          </motion.h1>

          {/* Subtitle */}
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.2 }}
            className="text-base sm:text-xl text-slate-600 dark:text-rose-100/80 max-w-3xl mx-auto leading-relaxed font-medium"
          >
            PDF faylni tashlashingiz bilan jarayon avtomatik boshlanadi: pufakchalar oq qutilarsiz tozalanadi, ranglari moslashadi va tayyor o'zbekcha PDF darhol yuklab beriladi.
          </motion.p>

          {/* Action Buttons */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.3 }}
            className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4"
          >
            <Link
              to="/app"
              className="relative group overflow-hidden w-full sm:w-auto flex items-center justify-center gap-3 px-9 py-4 rounded-2xl bg-gradient-to-r from-[#881337] via-[#be123c] to-[#ff1e56] text-white font-extrabold text-base shadow-glow hover:shadow-glow-crimson hover:scale-105 active:scale-95 transition-all duration-200"
            >
              <Zap className="w-5 h-5 text-rose-100 fill-rose-100" />
              <span>Manga / PDF Yuklashni Boshlash</span>
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              <div className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/25 to-transparent pointer-events-none" />
            </Link>

            <a
              href="#steps"
              className="w-full sm:w-auto px-8 py-4 rounded-2xl glass-panel text-slate-800 dark:text-rose-100 font-bold text-base hover:border-rose-500/60 transition-all"
            >
              Qanday Ishlaydi?
            </a>
          </motion.div>

          {/* 7D FLOATING CRIMSON DUAL-CARD SHOWCASE */}
          <motion.div
            initial={{ opacity: 0, y: 35 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.35 }}
            className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto pt-8"
          >
            <Tilt7DCard className="rounded-3xl border border-rose-500/35 shadow-glow bg-[#0e0307]/80">
              <div className="relative h-56 overflow-hidden rounded-3xl">
                <img
                  src="/backgrounds/crimson_lily.jpg"
                  alt="Crimson Lily 7D"
                  className="w-full h-full object-cover object-center scale-105 hover:scale-110 transition-transform duration-700"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#070205] via-transparent to-black/25" />
                <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between">
                  <div className="text-left">
                    <span className="text-[10px] font-black uppercase tracking-widest text-[#ff1e56]">
                      7D chuqurlik qatlami
                    </span>
                    <h3 className="text-sm font-bold text-white">Qora Obsidian & Qizil Liliya</h3>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#881337]/80 border border-rose-400/40 text-[10px] font-bold text-rose-100">
                    4K Tiniq
                  </span>
                </div>
              </div>
            </Tilt7DCard>

            <Tilt7DCard className="rounded-3xl border border-rose-500/35 shadow-glow bg-[#0e0307]/80">
              <div className="relative h-56 overflow-hidden rounded-3xl">
                <img
                  src="/backgrounds/bordeaux_smoke.jpg"
                  alt="Bordeaux Watercolor 7D"
                  className="w-full h-full object-cover object-center scale-105 hover:scale-110 transition-transform duration-700"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#070205] via-transparent to-black/25" />
                <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between">
                  <div className="text-left">
                    <span className="text-[10px] font-black uppercase tracking-widest text-rose-300">
                      Volumetrik Tuman
                    </span>
                    <h3 className="text-sm font-bold text-white">Bardovi Akvarel Atmosfera</h3>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#ff1e56]/75 border border-rose-300/40 text-[10px] font-bold text-white">
                    7D Parallax
                  </span>
                </div>
              </div>
            </Tilt7DCard>
          </motion.div>
        </div>
      </section>

      {/* 3 STEPS HOW IT WORKS */}
      <section id="steps" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="text-center mb-16 space-y-3">
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight">
            Atigi 3 Qadamda To'liq Bob Tayyor
          </h2>
          <p className="text-slate-500 dark:text-rose-200/70 max-w-lg mx-auto text-sm sm:text-base">
            Murakkab grafik dasturlarsiz va Photoshop kerakmasdan mangalarni professional tarzda tarjima qiling.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {steps.map((st, idx) => {
            const Icon = st.icon;
            return (
              <motion.div
                key={st.num}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.45, delay: idx * 0.1 }}
              >
                <Tilt7DCard className="p-8 rounded-3xl glass-panel group h-full">
                  <div className="flex items-center justify-between mb-6">
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-[#881337]/60 to-[#ff1e56]/40 border border-rose-500/40 text-rose-300 flex items-center justify-center shadow-glow group-hover:scale-110 transition-transform">
                      <Icon className="w-7 h-7" />
                    </div>
                    <span className="text-xs font-black tracking-wider uppercase px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/25 text-rose-300">
                      {st.badge}
                    </span>
                  </div>

                  <div className="text-5xl font-black text-rose-500/15 absolute bottom-4 right-6 select-none pointer-events-none">
                    {st.num}
                  </div>

                  <h3 className="text-xl font-bold mb-3">{st.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-rose-100/70 leading-relaxed max-w-xs">
                    {st.desc}
                  </p>
                </Tilt7DCard>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* FEATURES GRID */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="p-10 sm:p-14 rounded-3xl glass-panel relative overflow-hidden">
          <div className="text-center mb-14 space-y-3">
            <h2 className="text-3xl font-extrabold tracking-tight">
              Manga va Komikslar Uchun Maxsus Ishlab Chiqilgan
            </h2>
            <p className="text-slate-500 dark:text-rose-200/70 max-w-xl mx-auto text-sm sm:text-base">
              Oddiy tarjimonlar pufakcha shakli va shriftini buzadi. MangaUz esa speech bubble ichiga rang va shrift bilan moslab beradi.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((feat) => {
              const Icon = feat.icon;
              return (
                <Tilt7DCard
                  key={feat.title}
                  className="p-6 rounded-2xl bg-white/5 dark:bg-[#16070d]/90 border border-rose-500/20 hover:border-[#ff1e56]/50 transition-all"
                >
                  <div className={`w-12 h-12 rounded-xl bg-gradient-to-tr ${feat.gradient} ${feat.accent} flex items-center justify-center mb-4 border border-rose-500/25`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  <h3 className="text-base font-bold mb-2">{feat.title}</h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-rose-100/65 leading-relaxed">
                    {feat.desc}
                  </p>
                </Tilt7DCard>
              );
            })}
          </div>
        </div>
      </section>

      {/* FAQ SECTION */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="text-center mb-12 space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/15 border border-rose-500/30 text-xs font-semibold text-rose-300">
            <HelpCircle className="w-3.5 h-3.5 text-[#ff1e56]" />
            <span>Savol-Javoblar</span>
          </div>
          <h2 className="text-3xl font-bold tracking-tight">Ko'p Beriladigan Savollar</h2>
        </div>

        <div className="space-y-4">
          {faqs.map((f, idx) => (
            <Tilt7DCard key={idx} className="p-6 rounded-2xl glass-panel">
              <h4 className="text-base font-bold mb-2 flex items-start gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-[#ff1e56] shrink-0 mt-0.5" />
                <span>{f.q}</span>
              </h4>
              <p className="text-sm text-slate-600 dark:text-rose-100/70 pl-7 leading-relaxed">
                {f.a}
              </p>
            </Tilt7DCard>
          ))}
        </div>
      </section>

      {/* BOTTOM CTA */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <Tilt7DCard className="p-10 sm:p-14 rounded-3xl bg-gradient-to-r from-[#4c0519] via-[#881337] to-[#1a050c] border border-rose-500/40 text-white text-center shadow-glow-lg">
          <div className="relative z-10 max-w-2xl mx-auto space-y-6">
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight">
              Manga sahifasini hoziroq tarjima qiling
            </h2>
            <p className="text-rose-100/80 text-sm sm:text-base">
              Ro'yxatdan o'tish shart emas. PDF yoki rasmni tashlang va AI bir zumda tozalab o'zbekchaga o'girib beradi.
            </p>
            <Link
              to="/app"
              className="relative group overflow-hidden inline-flex items-center gap-2.5 px-8 py-4 rounded-xl bg-gradient-to-r from-[#be123c] to-[#ff1e56] text-white font-extrabold hover:shadow-glow-crimson active:scale-95 transition-all shadow-md"
            >
              <Zap className="w-5 h-5 text-rose-100 fill-rose-100" />
              <span>Yuklash Oynasiga O'tish</span>
              <div className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/25 to-transparent pointer-events-none" />
            </Link>
          </div>
        </Tilt7DCard>
      </section>
    </div>
  );
};
