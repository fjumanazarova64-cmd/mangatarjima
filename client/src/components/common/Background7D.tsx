import React, { useEffect, useRef } from 'react';

interface Petal {
  x: number;
  y: number;
  z: number; // 0.3 (uzoq) .. 1.0 (yaqin)
  vx: number;
  vy: number;
  size: number;
  angle: number;
  spin: number;
  swayPhase: number;
  type: 'petal' | 'ember';
  color: string;
  alpha: number;
}

/**
 * 7D Fazoviy Fon Tizimi:
 * 1. Qizil-bardovi akvarel tumani (bordeaux_smoke.jpg) — chuqur Z-tekislik
 * 2. Qora obsidean ustidagi qizil liliyalar (crimson_lily.jpg) — o'rta Z-tekislik + nafas oluvchi chayqalish
 * 3. Sichqoncha va skrollga bog'langan 3D/7D parallas burchaklari
 * 4. Volumetrik qizil va bardovi nur halqalari
 * 5. Yaponcha Kanji suv belgilari
 * 6. HTML5 Canvas 7D uchuvchi gulbarglar va cho'g' uchqunlari (shamol va sichqoncha bilan o'zaro ta'sir)
 */
export const Background7D: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const smokeLayerRef = useRef<HTMLDivElement>(null);
  const lilyLayerRef = useRef<HTMLDivElement>(null);
  const auraLayerRef = useRef<HTMLDivElement>(null);
  const kanjiLayerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let scrollFactor = 0;
    let animFrame = 0;

    const handleMouseMove = (e: MouseEvent) => {
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      targetX = (e.clientX / w - 0.5) * 2;
      targetY = (e.clientY / h - 0.5) * 2;
    };

    const handleScroll = () => {
      scrollFactor = Math.min(1.5, window.scrollY / 900);
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('scroll', handleScroll, { passive: true });

    // Canvas 7D Particles Setup
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    let width = (canvas ? (canvas.width = window.innerWidth) : window.innerWidth);
    let height = (canvas ? (canvas.height = window.innerHeight) : window.innerHeight);

    const handleResize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      if (canvas) {
        canvas.width = width;
        canvas.height = height;
      }
    };
    window.addEventListener('resize', handleResize);

    const colors = [
      '#ff1e56', // Yagona yorqin qizil
      '#e11d48', // To'q qizil
      '#9f1239', // Bardovi
      '#881337', // Chuqur bardovi
      '#fb7185', // Och pushti-qizil
    ];

    const particles: Petal[] = Array.from({ length: 42 }, (_, i) => {
      const isEmber = i % 3 === 0;
      const z = 0.35 + Math.random() * 0.65;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        z,
        vx: (Math.random() - 0.5) * 0.45 * z,
        vy: isEmber ? -(0.35 + Math.random() * 0.7) * z : (0.45 + Math.random() * 0.85) * z,
        size: isEmber ? (1.5 + Math.random() * 2.8) * z : (5 + Math.random() * 9) * z,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.025,
        swayPhase: Math.random() * Math.PI * 2,
        type: isEmber ? 'ember' : 'petal',
        color: colors[i % colors.length],
        alpha: 0.25 + z * 0.55,
      };
    });

    const tick = () => {
      // Smooth spring-damping lerp
      currentX += (targetX - currentX) * 0.06;
      currentY += (targetY - currentY) * 0.06;

      if (smokeLayerRef.current) {
        smokeLayerRef.current.style.transform =
          `perspective(1400px) translate3d(${currentX * -14}px, ${currentY * -14 - scrollFactor * 28}px, -40px) rotateX(${currentY * 2.5}deg) rotateY(${currentX * -2.5}deg) scale(1.12)`;
      }
      if (lilyLayerRef.current) {
        lilyLayerRef.current.style.transform =
          `perspective(1400px) translate3d(${currentX * 26}px, ${currentY * 22 - scrollFactor * 45}px, 35px) rotateX(${currentY * -4.5}deg) rotateY(${currentX * 4.5}deg) scale(1.06)`;
      }
      if (auraLayerRef.current) {
        auraLayerRef.current.style.transform =
          `translate3d(${currentX * 48}px, ${currentY * 38}px, 0)`;
      }
      if (kanjiLayerRef.current) {
        kanjiLayerRef.current.style.transform =
          `translate3d(${currentX * -32}px, ${currentY * -26 - scrollFactor * 60}px, 20px)`;
      }

      if (ctx) {
        ctx.clearRect(0, 0, width, height);
        for (const p of particles) {
          p.swayPhase += 0.02;
          p.angle += p.spin;
          const windX = currentX * 0.9 * p.z;
          p.x += p.vx + Math.sin(p.swayPhase) * 0.45 * p.z + windX;
          p.y += p.vy + currentY * 0.25 * p.z;

          if (p.y > height + 30) {
            p.y = -25;
            p.x = Math.random() * width;
          } else if (p.y < -30) {
            p.y = height + 25;
            p.x = Math.random() * width;
          }
          if (p.x > width + 30) p.x = -25;
          if (p.x < -30) p.x = width + 25;

          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.globalAlpha = p.alpha;

          if (p.type === 'ember') {
            ctx.shadowBlur = 12 * p.z;
            ctx.shadowColor = '#ff1e56';
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(0, 0, p.size, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.rotate(p.angle);
            ctx.shadowBlur = 10 * p.z;
            ctx.shadowColor = 'rgba(225, 29, 72, 0.55)';
            const grad = ctx.createLinearGradient(-p.size, -p.size, p.size, p.size);
            grad.addColorStop(0, p.color);
            grad.addColorStop(1, '#4c0519');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.ellipse(0, 0, p.size, p.size * 0.44, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      animFrame = requestAnimationFrame(tick);
    };

    animFrame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(animFrame);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden bg-[#070205]"
      aria-hidden="true"
    >
      {/* 1-QATLAM: CHUQUR BARDOVI AKVAREL TUMANI (bordeaux_smoke.jpg) */}
      <div
        ref={smokeLayerRef}
        className="absolute -inset-12 will-change-transform"
      >
        <img
          src="/backgrounds/bordeaux_smoke.jpg"
          alt=""
          className="w-full h-full object-cover object-center opacity-40 dark:opacity-55 animate-7d-smoke mix-blend-screen"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#070205]/70 via-[#15040b]/50 to-[#070205]/95" />
      </div>

      {/* 2-QATLAM: VOLUMETRIK QIZIL VA BARDOVI NUR ORBLARI */}
      <div ref={auraLayerRef} className="absolute inset-0 will-change-transform">
        <div className="absolute -top-24 -left-24 w-[620px] h-[620px] rounded-full bg-[#9f1239]/25 blur-[140px] animate-pulse-glow" />
        <div className="absolute top-1/3 right-1/4 w-[480px] h-[480px] rounded-full bg-[#ff1e56]/15 blur-[130px] animate-pulse-glow" />
        <div className="absolute -bottom-32 left-1/3 w-[560px] h-[560px] rounded-full bg-[#881337]/30 blur-[150px] animate-pulse-glow" />
      </div>

      {/* 3-QATLAM: QORA OBSIDIAN VA QIZIL LILIYA (crimson_lily.jpg) */}
      <div
        ref={lilyLayerRef}
        className="absolute inset-0 will-change-transform"
      >
        {/* O'ng pastki qismdagi asosiy yorqin liliya guli */}
        <div className="absolute bottom-0 right-0 w-[85vw] sm:w-[60vw] lg:w-[46vw] h-[85vh] animate-7d-lily">
          <img
            src="/backgrounds/crimson_lily.jpg"
            alt=""
            className="w-full h-full object-cover object-bottom opacity-85 mix-blend-lighten filter saturate-125 contrast-110"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-transparent via-transparent to-[#070205]" />
          <div className="absolute inset-0 bg-gradient-to-l from-transparent via-transparent to-[#070205]" />
        </div>

        {/* Chap yuqoridagi aks ettirilgan chuqur bardovi aks-sado (7D muvozanat uchun) */}
        <div className="hidden lg:block absolute -top-12 -left-16 w-[36vw] h-[55vh] opacity-35 rotate-180">
          <img
            src="/backgrounds/crimson_lily.jpg"
            alt=""
            className="w-full h-full object-cover object-bottom mix-blend-lighten filter blur-[1.5px] saturate-125"
          />
        </div>
      </div>

      {/* 4-QATLAM: KIBER-BARDOVI TO'R VA YAPONCHA KANJI */}
      <div ref={kanjiLayerRef} className="absolute inset-0 will-change-transform">
        <div className="absolute inset-0 bg-cyber-grid bg-[size:48px_48px] opacity-40" />
        <div className="kanji-watermark text-[22vw] top-8 -left-10 text-rose-500 animate-kanji-drift">
          紅蓮
        </div>
        <div className="kanji-watermark text-[18vw] top-[42%] -right-8 text-brand-500 animate-kanji-drift">
          漫画
        </div>
        <div className="kanji-watermark text-[16vw] bottom-10 left-12 text-rose-700 animate-kanji-drift">
          翻訳
        </div>
      </div>

      {/* 5-QATLAM: 7D JONLI GULBARGLAR VA CHO'G' ZARRALARI */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none"
      />

      {/* 6-QATLAM: O'QILISH UCHUN VIGNETTE PARDA */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_25%,rgba(7,2,5,0.75)_100%)]" />
    </div>
  );
};
