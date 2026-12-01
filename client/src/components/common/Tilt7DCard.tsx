import React, { useState, useRef } from 'react';

interface Tilt7DCardProps {
  children: React.ReactNode;
  className?: string;
  glowColor?: string;
}

/**
 * 7D Interaktiv Karta:
 * - Sichqoncha harakatiga qarab 3D egilish (tilt)
 * - Ichki qizil-bardovi yorug'lik nuri (spotlight)
 * - Chuqurlik (translateZ) effekti
 */
export const Tilt7DCard: React.FC<Tilt7DCardProps> = ({
  children,
  className = '',
  glowColor = 'rgba(255, 30, 86, 0.22)',
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [transform, setTransform] = useState('perspective(1200px) rotateX(0deg) rotateY(0deg) scale3d(1,1,1)');
  const [spot, setSpot] = useState({ x: 50, y: 50, opacity: 0 });

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const rx = ((y / rect.height) - 0.5) * -10;
    const ry = ((x / rect.width) - 0.5) * 10;

    setTransform(`perspective(1200px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale3d(1.015, 1.015, 1.015)`);
    setSpot({
      x: (x / rect.width) * 100,
      y: (y / rect.height) * 100,
      opacity: 1,
    });
  };

  const handleLeave = () => {
    setTransform('perspective(1200px) rotateX(0deg) rotateY(0deg) scale3d(1,1,1)');
    setSpot((s) => ({ ...s, opacity: 0 }));
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{ transform }}
      className={`relative overflow-hidden transition-transform duration-200 ease-out preserve-3d ${className}`}
    >
      {/* Harakatlanuvchi qizil-bardovi nur dog'i */}
      <div
        className="pointer-events-none absolute -inset-px transition-opacity duration-300"
        style={{
          opacity: spot.opacity,
          background: `radial-gradient(450px circle at ${spot.x}% ${spot.y}%, ${glowColor}, transparent 60%)`,
        }}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
};
