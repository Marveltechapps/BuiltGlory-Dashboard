import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Icon } from '../../../components/ui/Icon';
import { useReducedMotion } from '../hooks/useReducedMotion';
import styles from './LoginVisual.module.css';

/*
 * Sign-in visuals: animated dusk skyline, property showcase and count-up stats.
 * All artwork is inline SVG so it works offline.
 *
 * The keyframes and the `bgl-*` helper classes are global (rendered once by the login page through a
 * <style> tag) because the artwork sets `animation` inline, which CSS modules cannot rename.
 */
export const LOGIN_KEYFRAMES = `
@keyframes bgl-twinkle { 0%,100% { opacity: .25 } 50% { opacity: 1 } }
@keyframes bgl-window { 0%,100% { opacity: .95 } 45% { opacity: .95 } 50% { opacity: .2 } 55% { opacity: .95 } }
@keyframes bgl-drift { from { transform: translateX(-12%) } to { transform: translateX(112%) } }
@keyframes bgl-glow { 0%,100% { opacity: .55; transform: scale(1) } 50% { opacity: .8; transform: scale(1.06) } }
@keyframes bgl-rise { from { opacity: 0; transform: translateY(14px) } to { opacity: 1; transform: none } }
@keyframes bgl-kenburns { from { transform: scale(1.02) } to { transform: scale(1.12) translate(-1.5%, -1%) } }
@keyframes bgl-shine { from { transform: translateX(-120%) skewX(-20deg) } to { transform: translateX(260%) skewX(-20deg) } }
@keyframes bgl-blob { 0%,100% { transform: translate(0,0) scale(1) } 33% { transform: translate(30px,-24px) scale(1.08) } 66% { transform: translate(-22px,18px) scale(.94) } }
@keyframes bgl-beam { 0%,100% { transform: rotate(-8deg) } 50% { transform: rotate(8deg) } }
@keyframes bgl-progress { from { transform: scaleX(0) } to { transform: scaleX(1) } }
.bgl-rise { animation: bgl-rise .7s cubic-bezier(.2,.7,.2,1) both }
.bgl-shine::after { content: ''; position: absolute; inset: 0; width: 40%; background: linear-gradient(90deg, transparent, rgba(255,255,255,.35), transparent); transform: translateX(-120%) skewX(-20deg); }
.bgl-shine:hover::after, .bgl-shine:focus-visible::after { animation: bgl-shine .9s ease }
@media (prefers-reduced-motion: reduce) {
  .bgl-anim, .bgl-anim *, .bgl-rise, .bgl-shine::after { animation: none !important; transition: none !important }
}
`;

const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(' ');

/* Deterministic pseudo-random so the skyline is the same on every load. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

interface Building {
  x: number;
  w: number;
  h: number;
  windows: Array<{ x: number; y: number; lit: boolean; blink: boolean; delay: number }>;
  roof: 'flat' | 'spire' | 'step';
}

function makeSkyline(seed: number, count: number, minH: number, maxH: number, ground: number, winSize: number): Building[] {
  const r = seeded(seed);
  const out: Building[] = [];
  let x = -20;
  for (let i = 0; i < count && x < 820; i++) {
    const w = 38 + Math.round(r() * 52);
    const h = minH + Math.round(r() * (maxH - minH));
    const windows: Building['windows'] = [];
    const cols = Math.max(2, Math.floor((w - 10) / (winSize * 2.2)));
    const rows = Math.floor((h - 18) / (winSize * 2.4));
    const gapX = (w - cols * winSize) / (cols + 1);
    for (let row = 0; row < rows; row++) {
      for (let c = 0; c < cols; c++) {
        const lit = r() > 0.52;
        windows.push({ x: x + gapX + c * (winSize + gapX), y: ground - h + 12 + row * winSize * 2.4, lit, blink: lit && r() > 0.86, delay: Math.round(r() * 9000) });
      }
    }
    out.push({ x, w, h, windows, roof: r() > 0.82 ? 'spire' : r() > 0.7 ? 'step' : 'flat' });
    x += w + 2 + Math.round(r() * 10);
  }
  return out;
}

function SkylineLayer({ buildings, ground, fill, windowFill, winSize }: { buildings: Building[]; ground: number; fill: string; windowFill: string; winSize: number }) {
  return (
    <g>
      {buildings.map((b, i) => (
        <g key={i}>
          <rect x={b.x} y={ground - b.h} width={b.w} height={b.h + 40} fill={fill} />
          {b.roof === 'spire' && <path d={`M${b.x + b.w / 2 - 3} ${ground - b.h} L${b.x + b.w / 2} ${ground - b.h - 34} L${b.x + b.w / 2 + 3} ${ground - b.h} Z`} fill={fill} />}
          {b.roof === 'step' && <rect x={b.x + b.w * 0.2} y={ground - b.h - 14} width={b.w * 0.6} height={16} fill={fill} />}
          {b.windows.map((w, j) =>
            w.lit ? (
              <rect key={j} x={w.x} y={w.y} width={winSize} height={winSize * 1.3} rx={0.6} fill={windowFill} style={w.blink ? { animation: `bgl-window 7s ${w.delay}ms infinite` } : undefined} />
            ) : null,
          )}
        </g>
      ))}
    </g>
  );
}

/** Full-bleed animated dusk skyline with parallax depth. */
export function SkylineScene({ className, parallax = { x: 0, y: 0 } }: { className?: string; parallax?: { x: number; y: number } }) {
  const back = useMemo(() => makeSkyline(7, 26, 120, 260, 520, 3), []);
  const mid = useMemo(() => makeSkyline(21, 22, 90, 220, 548, 4), []);
  const front = useMemo(() => makeSkyline(53, 18, 60, 170, 580, 5), []);
  const stars = useMemo(() => {
    const r = seeded(99);
    return Array.from({ length: 70 }, () => ({ x: r() * 800, y: r() * 260, s: 0.6 + r() * 1.4, d: Math.round(r() * 4000) }));
  }, []);
  const layer = (f: number): CSSProperties => ({ transform: `translate(${parallax.x * f}px, ${parallax.y * f}px)`, transition: 'transform .4s ease-out' });

  return (
    <svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMax slice" className={cx('bgl-anim', className)} aria-hidden="true">
      <defs>
        <linearGradient id="bgl-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0a1640" />
          <stop offset=".45" stopColor="#1e3a8a" />
          <stop offset=".75" stopColor="#3b5fd9" />
          <stop offset="1" stopColor="#f59e9e" />
        </linearGradient>
        <radialGradient id="bgl-sun" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#fde68a" stopOpacity=".95" />
          <stop offset=".35" stopColor="#fb923c" stopOpacity=".5" />
          <stop offset="1" stopColor="#fb7185" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="bgl-ground" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b1437" />
          <stop offset="1" stopColor="#050a1f" />
        </linearGradient>
        <linearGradient id="bgl-beam" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#bfdbfe" stopOpacity=".35" />
          <stop offset="1" stopColor="#bfdbfe" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="800" height="600" fill="url(#bgl-sky)" />
      <g style={layer(-0.3)}>
        {stars.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r={s.s} fill="#fff" style={{ animation: `bgl-twinkle ${3 + (i % 4)}s ${s.d}ms infinite` }} />
        ))}
      </g>
      {/* searchlights */}
      <g opacity=".7">
        <path d="M190 560 L150 120 L230 120 Z" fill="url(#bgl-beam)" style={{ transformOrigin: '190px 560px', animation: 'bgl-beam 9s ease-in-out infinite' }} />
        <path d="M640 560 L600 140 L680 140 Z" fill="url(#bgl-beam)" style={{ transformOrigin: '640px 560px', animation: 'bgl-beam 11s ease-in-out -3s infinite' }} />
      </g>
      <g style={layer(-0.5)}>
        <circle cx="610" cy="430" r="190" fill="url(#bgl-sun)" style={{ transformOrigin: '610px 430px', animation: 'bgl-glow 8s ease-in-out infinite' }} />
      </g>
      {/* drifting clouds */}
      <g opacity=".35" fill="#c7d2fe">
        <g style={{ animation: 'bgl-drift 70s linear infinite' }}>
          <ellipse cx="0" cy="150" rx="90" ry="14" />
          <ellipse cx="40" cy="140" rx="50" ry="12" />
        </g>
        <g style={{ animation: 'bgl-drift 95s linear -40s infinite' }}>
          <ellipse cx="0" cy="230" rx="120" ry="12" />
          <ellipse cx="-40" cy="222" rx="60" ry="10" />
        </g>
      </g>
      <g style={layer(0.25)}>
        <SkylineLayer buildings={back} ground={520} fill="#27408f" windowFill="#93c5fd" winSize={3} />
      </g>
      <g style={layer(0.55)}>
        <SkylineLayer buildings={mid} ground={548} fill="#16255e" windowFill="#fde68a" winSize={4} />
        {/* construction crane: new projects */}
        <g stroke="#f59e0b" strokeWidth="2.2" fill="none" opacity=".9">
          <path d="M470 548 V300 M470 312 H600 M470 312 H430 M470 300 L520 312 M470 300 L440 312" />
          <path d="M585 312 V350" strokeWidth="1.2" />
          <rect x="579" y="350" width="12" height="9" fill="#f59e0b" stroke="none" />
          <circle cx="470" cy="298" r="2.5" fill="#ef4444" stroke="none" style={{ animation: 'bgl-twinkle 1.6s infinite' }} />
        </g>
      </g>
      <g style={layer(0.9)}>
        <SkylineLayer buildings={front} ground={580} fill="#0b1437" windowFill="#fcd34d" winSize={5} />
        <rect y="575" width="800" height="40" fill="url(#bgl-ground)" />
      </g>
    </svg>
  );
}

/* ---------------------------- property artwork --------------------------- */

function Sky({ id, top, bottom }: { id: string; top: string; bottom: string }) {
  return (
    <>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={top} />
          <stop offset="1" stopColor={bottom} />
        </linearGradient>
      </defs>
      <rect width="400" height="250" fill={`url(#${id})`} />
    </>
  );
}

function Tree({ x, y, s = 1, c = '#15803d' }: { x: number; y: number; s?: number; c?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-2" y="0" width="4" height="16" fill="#78350f" />
      <circle cx="0" cy="-4" r="11" fill={c} />
      <circle cx="-7" cy="2" r="7" fill={c} />
      <circle cx="7" cy="2" r="7" fill={c} />
    </g>
  );
}

function Palm({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} stroke="#166534" strokeWidth="4" strokeLinecap="round" fill="none">
      <path d="M0 0 Q4 -30 0 -58" stroke="#92400e" strokeWidth="4" />
      <path d="M0 -58 Q-20 -64 -32 -50 M0 -58 Q20 -66 34 -52 M0 -58 Q-8 -78 -24 -80 M0 -58 Q10 -78 26 -78" />
    </g>
  );
}

function ApartmentArt() {
  return (
    <svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" className={styles.fill}>
      <Sky id="ap-sky" top="#60a5fa" bottom="#dbeafe" />
      <circle cx="320" cy="58" r="26" fill="#fef3c7" />
      <rect x="0" y="200" width="400" height="50" fill="#86efac" />
      <rect x="0" y="214" width="400" height="36" fill="#4ade80" />
      {[0, 1].map((t) => (
        <g key={t} transform={`translate(${110 + t * 120} ${t ? 50 : 26})`}>
          <rect width="96" height={t ? 154 : 178} fill={t ? '#e2e8f0' : '#f8fafc'} />
          <rect x="-4" y="-6" width="104" height="8" fill="#334155" />
          {Array.from({ length: t ? 7 : 8 }).map((_, r) =>
            [0, 1, 2].map((c) => (
              <g key={`${r}-${c}`}>
                <rect x={10 + c * 28} y={10 + r * 21} width="20" height="13" fill={(r + c + t) % 4 === 0 ? '#fde68a' : '#93c5fd'} />
                <rect x={8 + c * 28} y={23 + r * 21} width="24" height="2.5" fill="#64748b" />
              </g>
            )),
          )}
        </g>
      ))}
      <rect x="140" y="186" width="34" height="18" fill="#1e3a8a" rx="2" />
      <Tree x={70} y={190} s={1.3} />
      <Tree x={95} y={196} s={0.9} c="#16a34a" />
      <Tree x={352} y={192} s={1.2} />
      <Tree x={226} y={198} s={0.8} c="#16a34a" />
    </svg>
  );
}

function VillaArt() {
  return (
    <svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" className={styles.fill}>
      <Sky id="vi-sky" top="#f97316" bottom="#fde68a" />
      <circle cx="80" cy="70" r="30" fill="#fff7ed" opacity=".9" />
      <rect x="0" y="190" width="400" height="60" fill="#a3e635" />
      <rect x="150" y="205" width="200" height="30" rx="4" fill="#38bdf8" />
      <path d="M160 214 h40 M220 222 h50 M290 214 h40" stroke="#e0f2fe" strokeWidth="2" strokeLinecap="round" />
      <g transform="translate(110 92)">
        <rect x="0" y="40" width="200" height="66" fill="#fafaf9" />
        <rect x="30" y="0" width="140" height="44" fill="#f5f5f4" />
        <rect x="-8" y="36" width="216" height="8" fill="#44403c" />
        <rect x="22" y="-6" width="156" height="8" fill="#44403c" />
        <rect x="42" y="10" width="40" height="24" fill="#bae6fd" />
        <rect x="96" y="10" width="62" height="24" fill="#fde68a" />
        <rect x="14" y="56" width="56" height="34" fill="#bae6fd" />
        <rect x="84" y="56" width="26" height="50" fill="#78350f" />
        <rect x="124" y="56" width="62" height="34" fill="#fde68a" />
      </g>
      <Palm x={78} y={198} />
      <Palm x={352} y={196} />
      <Tree x={40} y={196} s={0.9} />
    </svg>
  );
}

function SeniorArt() {
  return (
    <svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" className={styles.fill}>
      <Sky id="se-sky" top="#a78bfa" bottom="#fce7f3" />
      <circle cx="330" cy="62" r="24" fill="#fff" opacity=".9" />
      <rect x="0" y="196" width="400" height="54" fill="#bbf7d0" />
      <g transform="translate(96 60)">
        <rect width="150" height="140" fill="#fff7ed" />
        <rect x="-6" y="-8" width="162" height="10" fill="#7c2d12" />
        {[0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => <rect key={`${r}${c}`} x={12 + c * 34} y={12 + r * 28} width="24" height="16" fill={(r + c) % 3 === 0 ? '#fde68a' : '#c7d2fe'} />))}
        {/* step-free ramp and handrail */}
        <path d="M150 140 L214 140 L150 118 Z" fill="#e7e5e4" />
        <path d="M150 112 L214 134" stroke="#57534e" strokeWidth="2.5" />
        <rect x="58" y="118" width="34" height="22" fill="#7c3aed" />
      </g>
      {/* lift tower */}
      <rect x="250" y="70" width="34" height="130" fill="#e0e7ff" />
      <rect x="258" y="84" width="18" height="26" fill="#6366f1" />
      {/* hospital nearby */}
      <g transform="translate(318 132)">
        <rect width="58" height="66" fill="#fff" />
        <rect x="22" y="12" width="14" height="40" fill="#ef4444" />
        <rect x="9" y="25" width="40" height="14" fill="#ef4444" />
      </g>
      <Tree x={50} y={192} s={1.2} c="#22c55e" />
    </svg>
  );
}

function NriArt() {
  return (
    <svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" className={styles.fill}>
      <Sky id="nr-sky" top="#0ea5e9" bottom="#e0f2fe" />
      {/* plane on its way home */}
      <g transform="translate(250 50) rotate(-8)">
        <path d="M0 0 L60 0 Q70 0 70 6 Q70 12 60 12 L0 12 L-8 2 Z" fill="#fff" />
        <path d="M24 6 L8 30 L18 30 L40 8 Z M8 2 L0 -12 L8 -12 L18 2 Z" fill="#e2e8f0" />
      </g>
      <path d="M40 80 Q160 20 250 54" stroke="#fff" strokeWidth="2" strokeDasharray="6 6" fill="none" opacity=".8" />
      <rect x="0" y="196" width="400" height="54" fill="#86efac" />
      <g transform="translate(130 96)">
        <rect width="140" height="104" fill="#f8fafc" />
        <path d="M-12 4 L70 -46 L152 4 Z" fill="#1d4ed8" />
        <rect x="16" y="22" width="34" height="26" fill="#bae6fd" />
        <rect x="90" y="22" width="34" height="26" fill="#bae6fd" />
        <rect x="56" y="58" width="28" height="46" fill="#92400e" />
        <circle cx="79" cy="82" r="2" fill="#fde68a" />
      </g>
      {/* key + shield: looked after while away */}
      <g transform="translate(300 150)">
        <path d="M0 0 L26 -10 L52 0 V22 Q52 44 26 54 Q0 44 0 22 Z" fill="#16a34a" />
        <path d="M14 22 L23 31 L39 14" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <Tree x={70} y={192} s={1.2} />
      <Tree x={100} y={198} s={0.8} c="#16a34a" />
    </svg>
  );
}

interface Showcase {
  art: () => ReactNode;
  title: string;
  place: string;
  price: string;
  badge: { label: string; icon: string; tone: string };
}

const SHOWCASE: Showcase[] = [
  { art: ApartmentArt, title: '3 BHK Apartment', place: 'Sarjapur Road, Bengaluru', price: '₹85 L', badge: { label: 'Verified by Builtglory', icon: 'badge-check', tone: 'rgba(16, 185, 129, 0.9)' } },
  { art: VillaArt, title: 'Villa with private pool', place: 'ECR, Chennai', price: '₹2.4 Cr', badge: { label: 'For sale', icon: 'badge-check', tone: 'rgba(59, 130, 246, 0.9)' } },
  { art: SeniorArt, title: 'Senior-friendly home', place: 'Adyar, Chennai · Lift · hospital 1.2 km', price: '₹4.5 Cr', badge: { label: 'Senior-friendly', icon: 'heart-handshake', tone: 'rgba(139, 92, 246, 0.9)' } },
  { art: NriArt, title: 'Home looked after for NRIs', place: 'OMR, Chennai · Buy + Maintenance', price: '₹1.04 Cr', badge: { label: 'NRI Maintenance', icon: 'globe-2', tone: 'rgba(14, 165, 233, 0.9)' } },
];

/** Rotating glass card with property artwork; pauses on hover or focus. */
export function PropertyShowcase({ className }: { className?: string }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (paused || reduced) return;
    const t = window.setTimeout(() => setIndex((i) => (i + 1) % SHOWCASE.length), 5000);
    return () => window.clearTimeout(t);
  }, [index, paused, reduced]);
  const cur = SHOWCASE[index]!;

  return (
    <div
      className={cx('bgl-anim', styles.showcase, className)}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      aria-roledescription="carousel"
      aria-label="Featured homes"
    >
      <div className={styles.media}>
        {SHOWCASE.map((s, i) => {
          const Art = s.art;
          return (
            <div key={s.title} aria-hidden={i !== index} className={styles.slide} style={{ opacity: i === index ? 1 : 0 }}>
              <div className={styles.fill} style={i === index ? { animation: 'bgl-kenburns 6s ease-out both' } : undefined}>
                <Art />
              </div>
            </div>
          );
        })}
        <div className={styles.mediaShade} />
        {SHOWCASE.map((s, i) => (
          <span
            key={s.badge.label}
            className={styles.badge}
            style={{ background: s.badge.tone, opacity: i === index ? 1 : 0, transform: i === index ? 'translateY(0)' : 'translateY(-8px)' }}
            aria-hidden={i !== index}
          >
            <Icon name={s.badge.icon} size={14} /> {s.badge.label}
          </span>
        ))}
      </div>
      <div className={styles.caption} aria-live="polite">
        <div key={index} className={cx('bgl-rise', styles.captionRow)}>
          <div style={{ minWidth: 0 }}>
            <p className={styles.captionTitle}>{cur.title}</p>
            <p className={styles.captionPlace}>
              <span style={{ display: 'inline-flex', flexShrink: 0 }}><Icon name="map-pin" size={14} /></span>
              <span className={styles.truncate}>{cur.place}</span>
            </p>
          </div>
          <p className={styles.captionPrice}>{cur.price}</p>
        </div>
      </div>
      <div className={styles.dots}>
        {SHOWCASE.map((s, i) => (
          <button key={s.title} type="button" onClick={() => setIndex(i)} aria-label={`Show ${s.title}`} aria-current={i === index} className={styles.dot}>
            {i === index && <span key={`${index}-${paused}`} className={styles.dotFill} style={paused || reduced ? undefined : { animation: 'bgl-progress 5s linear both' }} />}
            {i < index && <span className={styles.dotPast} />}
          </button>
        ))}
      </div>
    </div>
  );
}

const COUNT_FMT = new Intl.NumberFormat('en-IN');

/** Counts up to a number once it is known; shows `fallback` until then. */
export function CountUp({ value, fallback }: { value: number | undefined; fallback: string }) {
  const [shown, setShown] = useState(0);
  const reduced = useReducedMotion();
  const raf = useRef(0);
  useEffect(() => {
    if (typeof value !== 'number') return;
    if (reduced) {
      setShown(value);
      return;
    }
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / 1400);
      setShown(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [value, reduced]);
  if (typeof value !== 'number') return <>{fallback}</>;
  return <>{COUNT_FMT.format(shown)}</>;
}
