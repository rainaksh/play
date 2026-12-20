import React, { useEffect, useId, useMemo, useRef } from 'react';
import { LiveWallpaperConfig } from '../types';

interface LiveWallpaperLayerProps {
  wallpaper: LiveWallpaperConfig;
  darkMode: boolean;
  contained?: boolean;
}

interface Particle {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
  twinkleSpeed: number;
  twinklePhase: number;
  isSparkle: boolean;
  hue: string;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, 'f').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(255,255,255,${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

const CLOUD_BACK_PATH =
  'M0,120 L0,82 Q45,54 95,72 Q145,28 215,52 Q270,18 340,48 Q410,16 485,52 Q545,28 605,60 Q665,36 720,62 Q780,22 850,48 Q915,24 980,58 Q1040,34 1105,62 Q1155,44 1200,72 L1200,120 Z';

const CLOUD_FRONT_PATH =
  'M0,120 L0,90 Q38,66 86,84 Q130,44 192,68 Q248,30 318,62 Q382,36 446,68 Q505,40 568,72 Q625,46 690,74 Q750,36 820,64 Q882,42 945,74 Q1008,46 1072,72 Q1135,44 1200,78 L1200,120 Z';

export const LiveWallpaperLayer: React.FC<LiveWallpaperLayerProps> = ({
  wallpaper,
  darkMode,
  contained = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const uid = useId().replace(/:/g, '');

  const cloudFillBack = useMemo(
    () => hexToRgba(wallpaper.cloudTint || '#EFF6FF', 0.48),
    [wallpaper.cloudTint]
  );
  const cloudFillMid = useMemo(
    () => hexToRgba(wallpaper.cloudTint || '#EFF6FF', 0.72),
    [wallpaper.cloudTint]
  );
  const cloudFillFront = useMemo(
    () => hexToRgba(wallpaper.cloudTint || '#EFF6FF', 0.96),
    [wallpaper.cloudTint]
  );
  const moonGlow = useMemo(
    () => hexToRgba(wallpaper.moonColor || '#F4F8FF', 0.38),
    [wallpaper.moonColor]
  );
  const moonOuterGlow = useMemo(
    () => hexToRgba(wallpaper.moonColor || '#F4F8FF', 0.14),
    [wallpaper.moonColor]
  );

  useEffect(() => {
    if (!wallpaper.enabled || wallpaper.particleStyle === 'none') return;
    const canvas = canvasRef.current;
    const host = containerRef.current;
    if (!canvas || !host) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let particles: Particle[] = [];
    let rafId = 0;
    let lastTime = performance.now();

    const makeParticles = (w: number, h: number): Particle[] => {
      const baseCount = Math.max(8, Math.round((wallpaper.particleDensity / 100) * (contained ? 55 : 135)));
      const style = wallpaper.particleStyle;
      const list: Particle[] = [];

      for (let i = 0; i < baseCount; i++) {
        const isBig = Math.random() < 0.2;
        if (style === 'snow') {
          list.push({
            x: Math.random() * w,
            y: Math.random() * h,
            r: isBig ? 2.4 + Math.random() * 2 : 1 + Math.random() * 1.4,
            vx: (Math.random() - 0.5) * 14,
            vy: 16 + Math.random() * 24,
            alpha: 0.45 + Math.random() * 0.5,
            twinkleSpeed: 1 + Math.random() * 1.5,
            twinklePhase: Math.random() * Math.PI * 2,
            isSparkle: false,
            hue: '#FFFFFF',
          });
        } else if (style === 'fireflies') {
          list.push({
            x: Math.random() * w,
            y: Math.random() * h,
            r: isBig ? 2.8 + Math.random() * 1.8 : 1.4 + Math.random() * 1.2,
            vx: (Math.random() - 0.5) * 18,
            vy: -6 - Math.random() * 14,
            alpha: 0.4 + Math.random() * 0.6,
            twinkleSpeed: 1.5 + Math.random() * 2.5,
            twinklePhase: Math.random() * Math.PI * 2,
            isSparkle: isBig,
            hue: Math.random() < 0.65 ? '#FDE68A' : '#6EE7B7',
          });
        } else if (style === 'aurora_motes') {
          list.push({
            x: Math.random() * w,
            y: Math.random() * h,
            r: isBig ? 2.5 + Math.random() * 1.8 : 1.1 + Math.random() * 1.3,
            vx: 5 + Math.random() * 10,
            vy: -4 - Math.random() * 10,
            alpha: 0.35 + Math.random() * 0.55,
            twinkleSpeed: 1.2 + Math.random() * 2,
            twinklePhase: Math.random() * Math.PI * 2,
            isSparkle: isBig,
            hue: Math.random() < 0.55 ? '#6EE7B7' : '#BAE6FD',
          });
        } else {
          // Crisp TypingClub-style twinkling stars + drifting cross sparkles
          list.push({
            x: Math.random() * w,
            y: Math.random() * (h * 0.88),
            r: isBig ? 1.8 + Math.random() * 1.3 : 0.7 + Math.random() * 1.1,
            vx: -(2.5 + Math.random() * 5),
            vy: (Math.random() - 0.5) * 1.2,
            alpha: 0.35 + Math.random() * 0.65,
            twinkleSpeed: 1.2 + Math.random() * 2.6,
            twinklePhase: Math.random() * Math.PI * 2,
            isSparkle: isBig && Math.random() < 0.55,
            hue: Math.random() < 0.82 ? '#FFFFFF' : '#BFDBFE',
          });
        }
      }
      return list;
    };

    const resize = () => {
      const rect = host.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      particles = makeParticles(width, height);
    };

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const speed = Math.max(0.2, wallpaper.animationSpeed || 1);

      ctx.clearRect(0, 0, width, height);

      // Soft vertical aurora curtains when using aurora_motes
      if (wallpaper.particleStyle === 'aurora_motes') {
        const wave = Math.sin(now * 0.0005 * speed);
        const grad = ctx.createLinearGradient(0, 0, width, height * 0.72);
        grad.addColorStop(0, 'rgba(16, 185, 129, 0.14)');
        grad.addColorStop(0.5 + wave * 0.12, 'rgba(56, 189, 248, 0.12)');
        grad.addColorStop(1, 'rgba(16, 185, 129, 0.02)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height * 0.78);
      }

      for (const p of particles) {
        if (!prefersReducedMotion) {
          p.x += p.vx * dt * speed;
          p.y += p.vy * dt * speed;

          if (p.x < -8) p.x = width + 8;
          if (p.x > width + 8) p.x = -8;
          if (p.y < -8) p.y = height + 8;
          if (p.y > height + 8) p.y = -8;
        }

        const twinkle = prefersReducedMotion
          ? 0.85
          : 0.45 + 0.55 * Math.sin(now * 0.0018 * p.twinkleSpeed * speed + p.twinklePhase);
        const opacity = Math.min(1, Math.max(0.08, p.alpha * twinkle));

        ctx.save();
        ctx.globalAlpha = opacity;
        ctx.fillStyle = p.hue;

        if (p.isSparkle) {
          // 4-point star sparkle + luminous core
          const arm = p.r * 3.1;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 0.85, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = p.hue;
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(p.x - arm, p.y);
          ctx.lineTo(p.x + arm, p.y);
          ctx.moveTo(p.x, p.y - arm);
          ctx.lineTo(p.x, p.y + arm);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    };

    resize();
    drawFrame(performance.now());

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        resize();
        if (prefersReducedMotion) drawFrame(performance.now());
      });
      observer.observe(host);
    } else {
      window.addEventListener('resize', resize);
    }

    if (!prefersReducedMotion) {
      const loop = (t: number) => {
        drawFrame(t);
        rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (observer) observer.disconnect();
      else window.removeEventListener('resize', resize);
    };
  }, [
    contained,
    wallpaper.animationSpeed,
    wallpaper.enabled,
    wallpaper.particleDensity,
    wallpaper.particleStyle,
  ]);

  if (!wallpaper.enabled) {
    return null;
  }

  const terrainStyle = wallpaper.terrainStyle || 'mountains';
  const safeVideoUrl =
    typeof wallpaper.videoUrl === 'string' && /^https:\/\/\S+/i.test(wallpaper.videoUrl.trim())
      ? wallpaper.videoUrl.trim()
      : null;

  const slowCloudDuration = `${Math.max(18, Math.round(54 / Math.max(0.25, wallpaper.animationSpeed || 1)))}s`;
  const fastCloudDuration = `${Math.max(12, Math.round(34 / Math.max(0.25, wallpaper.animationSpeed || 1)))}s`;

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`${
        contained ? 'absolute inset-0' : 'fixed inset-0'
      } z-0 pointer-events-none overflow-hidden select-none`}
      style={{
        background: `linear-gradient(180deg, ${wallpaper.skyTop} 0%, ${wallpaper.skyMiddle} 54%, ${wallpaper.skyBottom} 100%)`,
      }}
    >
      {/* Optional Live Looping Video Backdrop (HTTPS) */}
      {safeVideoUrl && (
        <video
          src={safeVideoUrl}
          autoPlay
          loop
          muted
          playsInline
          className="absolute inset-0 w-full h-full object-cover transition-opacity duration-500"
          style={{ opacity: Math.min(1, Math.max(0.15, wallpaper.imageOpacity ?? 0.55)) }}
        />
      )}

      {/* Optional Custom Image Backdrop */}
      {wallpaper.imageUrl && (
        <img
          src={wallpaper.imageUrl}
          alt=""
          className="absolute inset-0 w-full h-full object-cover transition-opacity duration-500"
          style={{ opacity: Math.min(1, Math.max(0.08, wallpaper.imageOpacity ?? 0.45)) }}
        />
      )}

      {/* Subtle Radial Vignette (theme-balanced for crisp foreground contrast) */}
      <div
        className="absolute inset-0 transition-colors duration-300"
        style={{
          background: darkMode
            ? 'radial-gradient(circle at 22% 28%, transparent 15%, rgba(2, 6, 23, 0.34) 100%)'
            : 'linear-gradient(180deg, rgba(248, 250, 252, 0.22) 0%, rgba(241, 245, 249, 0.14) 55%, rgba(226, 232, 240, 0.26) 100%)',
        }}
      />

      {/* 60fps Starfield / Fireflies / Snow / Aurora Canvas */}
      {wallpaper.particleStyle !== 'none' && (
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
      )}

      {/* Luminous Left Moon / Horizon Orb */}
      {wallpaper.moonEnabled && (
        <div
          className={`absolute ${
            contained
              ? 'top-[16%] left-[9%] w-16 h-16'
              : 'top-[14%] sm:top-[20%] left-[6%] sm:left-[10%] w-32 h-32 sm:w-48 sm:h-48 lg:w-56 lg:h-56'
          }`}
        >
          <div
            className="absolute -inset-8 sm:-inset-12 rounded-full blur-2xl"
            style={{ background: moonOuterGlow }}
          />
          <div
            className="absolute -inset-3 sm:-inset-5 rounded-full blur-xl"
            style={{ background: moonGlow }}
          />
          <svg
            viewBox="0 0 200 200"
            className="relative w-full h-full drop-shadow-[0_0_24px_rgba(255,255,255,0.45)]"
          >
            <defs>
              <radialGradient id={`moonFace-${uid}`} cx="38%" cy="35%" r="68%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="68%" stopColor={wallpaper.moonColor || '#F4F8FF'} />
                <stop offset="100%" stopColor={hexToRgba(wallpaper.skyBottom || '#235DA0', 0.28)} stopOpacity="0.96" />
              </radialGradient>
            </defs>
            <circle cx="100" cy="100" r="90" fill={`url(#moonFace-${uid})`} />
            <g fill={hexToRgba(wallpaper.skyMiddle || '#0E3366', 0.14)}>
              <circle cx="68" cy="70" r="22" />
              <circle cx="122" cy="58" r="14" />
              <circle cx="136" cy="108" r="26" />
              <circle cx="82" cy="126" r="19" />
              <circle cx="52" cy="106" r="10" />
              <circle cx="106" cy="148" r="13" />
              <circle cx="96" cy="88" r="9" />
            </g>
          </svg>
        </div>
      )}

      {/* Natural Landscape Terrain Silhouettes */}
      {terrainStyle !== 'none' && (
        <div
          className={`absolute inset-x-0 bottom-0 pointer-events-none ${
            contained ? 'h-[36%]' : 'h-[140px] sm:h-[205px] lg:h-[245px]'
          }`}
        >
          <svg
            viewBox="0 0 1200 180"
            preserveAspectRatio="none"
            className="w-full h-full"
          >
            {terrainStyle === 'mountains' && (
              <>
                <path
                  d="M0,180 L0,118 L120,62 L245,108 L390,38 L535,102 L680,46 L840,98 L995,34 L1120,86 L1200,58 L1200,180 Z"
                  fill={hexToRgba(wallpaper.skyTop, 0.48)}
                />
                <path
                  d="M0,180 L0,140 L165,90 L310,136 L475,78 L630,132 L785,84 L955,134 L1095,88 L1200,126 L1200,180 Z"
                  fill={hexToRgba(wallpaper.skyTop, 0.78)}
                />
              </>
            )}
            {terrainStyle === 'forest' && (
              <>
                <path
                  d="M0,180 L0,115 Q160,82 320,108 T660,96 T980,105 L1200,90 L1200,180 Z"
                  fill={hexToRgba(wallpaper.skyTop, 0.45)}
                />
                <path
                  d="M0,180 L0,138 L45,106 L80,138 L120,96 L160,138 L210,102 L250,138 L300,90 L345,138 L400,106 L440,138 L495,92 L540,138 L600,104 L645,138 L705,88 L750,138 L810,102 L855,138 L915,94 L960,138 L1025,100 L1070,138 L1135,96 L1175,138 L1200,122 L1200,180 Z"
                  fill={hexToRgba(wallpaper.skyTop, 0.82)}
                />
              </>
            )}
            {terrainStyle === 'dunes' && (
              <>
                <path
                  d="M0,180 L0,112 Q220,58 460,108 T940,86 Q1090,68 1200,98 L1200,180 Z"
                  fill={hexToRgba(wallpaper.skyMiddle, 0.56)}
                />
                <path
                  d="M0,180 L0,138 Q260,102 520,136 T1040,116 Q1130,110 1200,128 L1200,180 Z"
                  fill={hexToRgba(wallpaper.skyTop, 0.82)}
                />
              </>
            )}
            {terrainStyle === 'ocean' && (
              <>
                <path
                  d="M0,180 L0,116 Q150,96 300,114 T600,114 T900,114 T1200,114 L1200,180 Z"
                  fill={hexToRgba(wallpaper.skyMiddle, 0.58)}
                />
                <path
                  d="M0,180 L0,140 Q180,124 360,140 T720,140 T1080,140 L1200,134 L1200,180 Z"
                  fill={hexToRgba(wallpaper.skyTop, 0.8)}
                />
              </>
            )}
            {terrainStyle === 'meadow' && (
              <>
                <path
                  d="M0,180 L0,122 Q300,82 620,118 T1200,104 L1200,180 Z"
                  fill={hexToRgba(wallpaper.skyMiddle, 0.48)}
                />
                <path
                  d="M0,180 L0,146 Q280,118 590,142 T1200,130 L1200,180 Z"
                  fill={hexToRgba(wallpaper.skyTop, 0.78)}
                />
              </>
            )}
          </svg>
        </div>
      )}

      {/* Multi-Layer Seamless Drifting Horizon Clouds */}
      {wallpaper.cloudsEnabled && (
        <div
          className={`absolute inset-x-0 bottom-0 overflow-hidden ${
            contained ? 'h-[26%]' : 'h-[105px] sm:h-[145px] lg:h-[175px]'
          }`}
        >
          <div
            className="animate-cloud-drift-slow motion-reduce:animate-none absolute bottom-3 sm:bottom-5 left-0 flex w-[200%] h-full opacity-55"
            style={{ animationDuration: slowCloudDuration }}
          >
            <svg viewBox="0 0 1200 120" preserveAspectRatio="none" className="w-1/2 h-full shrink-0">
              <path d={CLOUD_BACK_PATH} fill={cloudFillBack} />
            </svg>
            <svg viewBox="0 0 1200 120" preserveAspectRatio="none" className="w-1/2 h-full shrink-0">
              <path d={CLOUD_BACK_PATH} fill={cloudFillBack} />
            </svg>
          </div>

          <div
            className="animate-cloud-drift-fast motion-reduce:animate-none absolute bottom-0 left-0 flex w-[200%] h-[78%] opacity-65"
            style={{ animationDuration: fastCloudDuration }}
          >
            <svg viewBox="0 0 1200 120" preserveAspectRatio="none" className="w-1/2 h-full shrink-0">
              <path d={CLOUD_FRONT_PATH} fill={cloudFillMid} />
            </svg>
            <svg viewBox="0 0 1200 120" preserveAspectRatio="none" className="w-1/2 h-full shrink-0">
              <path d={CLOUD_FRONT_PATH} fill={cloudFillMid} />
            </svg>
          </div>

          <div
            className="animate-cloud-drift-fast motion-reduce:animate-none absolute bottom-0 left-0 flex w-[200%] h-[42%] opacity-40"
            style={{ animationDuration: fastCloudDuration, animationDelay: '-10s' }}
          >
            <svg viewBox="0 0 1200 120" preserveAspectRatio="none" className="w-1/2 h-full shrink-0">
              <path d={CLOUD_FRONT_PATH} fill={cloudFillFront} />
            </svg>
            <svg viewBox="0 0 1200 120" preserveAspectRatio="none" className="w-1/2 h-full shrink-0">
              <path d={CLOUD_FRONT_PATH} fill={cloudFillFront} />
            </svg>
          </div>
        </div>
      )}
    </div>
  );
};

