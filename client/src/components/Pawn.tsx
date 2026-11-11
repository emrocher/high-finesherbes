/**
 * Pion SVG : forme + couleur + accessoire + petits yeux kawaii.
 * viewBox 0..100. Chaque forme définit où sont les yeux (ey) et le haut de
 * la tête (top) pour placer les chapeaux.
 */
import type { Accessory, PawnShape } from '@shared/constants';
import type { Profile } from '@shared/types';

interface ShapeDef {
  body: (c: string, d: string) => JSX.Element;
  ey: number; // hauteur des yeux
  ex: number; // écartement des yeux
  top: number; // haut de la tête
  eyes?: 'alien' | 'frog' | 'none';
}

const shade = (hex: string, amt: number) => {
  const n = parseInt(hex.slice(1), 16);
  const ch = (s: number) => Math.max(0, Math.min(255, ((n >> s) & 255) + amt));
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
};

const SHAPES: Record<PawnShape, ShapeDef> = {
  feuille: {
    ey: 56, ex: 9, top: 14,
    body: (c, d) => (
      <g stroke={d} strokeWidth={2.5}>
        <rect x={47} y={70} width={6} height={24} rx={3} fill={d} />
        {[-62, -32, 0, 32, 62].map((r, i) => (
          <ellipse key={r} cx={50} cy={i === 2 ? 42 : 48} rx={i === 2 ? 13 : 10} ry={i === 2 ? 32 : 26} fill={c}
            transform={`rotate(${r} 50 72)`} />
        ))}
      </g>
    ),
  },
  champi: {
    ey: 72, ex: 8, top: 14,
    body: (c, d) => (
      <g stroke={d} strokeWidth={2.5}>
        <path d="M34 56 Q32 92 40 94 L60 94 Q68 92 66 56 Z" fill="#fdf4e3" />
        <path d="M8 58 C8 18 92 18 92 58 Q50 66 8 58 Z" fill={c} />
        <circle cx={30} cy={40} r={6} fill="#fff" stroke="none" opacity={0.9} />
        <circle cx={55} cy={30} r={7} fill="#fff" stroke="none" opacity={0.9} />
        <circle cx={74} cy={46} r={5} fill="#fff" stroke="none" opacity={0.9} />
      </g>
    ),
  },
  alien: {
    ey: 50, ex: 13, top: 10, eyes: 'alien',
    body: (c, d) => (
      <path d="M50 8 C86 8 94 44 72 74 C62 90 38 90 28 74 C6 44 14 8 50 8 Z" fill={c} stroke={d} strokeWidth={2.5} />
    ),
  },
  chat: {
    ey: 54, ex: 13, top: 22,
    body: (c, d) => (
      <g stroke={d} strokeWidth={2.5} fill={c}>
        <path d="M16 40 L20 8 L42 26 Z" />
        <path d="M84 40 L80 8 L58 26 Z" />
        <ellipse cx={50} cy={58} rx={38} ry={34} />
        <path d="M44 64 Q50 70 56 64" fill="none" />
        <path d="M14 62 L32 64 M14 70 L32 68 M86 62 L68 64 M86 70 L68 68" strokeWidth={1.5} />
      </g>
    ),
  },
  flamme: {
    ey: 64, ex: 10, top: 12,
    body: (c, d) => (
      <g stroke={d} strokeWidth={2.5}>
        <path d="M50 4 C62 28 88 40 82 70 C78 92 22 92 18 70 C14 50 34 40 38 18 C44 32 52 30 50 4 Z" fill={c} />
        <path d="M50 46 C58 58 66 64 62 78 C58 88 42 88 38 78 C36 68 46 62 50 46 Z" fill={shade(c, 70)} stroke="none" />
      </g>
    ),
  },
  nuage: {
    ey: 58, ex: 12, top: 24,
    body: (c, d) => (
      <g fill={c} stroke={d} strokeWidth={2.5}>
        <path d="M22 82 C6 82 4 60 20 56 C16 36 40 28 48 40 C54 22 82 26 80 48 C96 50 96 82 78 82 Z" />
      </g>
    ),
  },
  cristal: {
    ey: 50, ex: 11, top: 8,
    body: (c, d) => (
      <g stroke={d} strokeWidth={2.5} strokeLinejoin="round">
        <polygon points="50,6 82,32 70,92 30,92 18,32" fill={c} />
        <polygon points="50,6 62,32 50,92 38,32" fill={shade(c, 50)} opacity={0.6} stroke="none" />
      </g>
    ),
  },
  fantome: {
    ey: 46, ex: 12, top: 12,
    body: (c, d) => (
      <path d="M18 92 L18 46 C18 4 82 4 82 46 L82 92 L71 84 L60 92 L50 84 L40 92 L29 84 Z"
        fill={c} stroke={d} strokeWidth={2.5} strokeLinejoin="round" />
    ),
  },
  grenouille: {
    ey: 30, ex: 20, top: 16, eyes: 'frog',
    body: (c, d) => (
      <g fill={c} stroke={d} strokeWidth={2.5}>
        <ellipse cx={50} cy={64} rx={42} ry={28} />
        <circle cx={30} cy={32} r={14} />
        <circle cx={70} cy={32} r={14} />
        <path d="M30 70 Q50 82 70 70" fill="none" />
      </g>
    ),
  },
  planete: {
    ey: 50, ex: 12, top: 18,
    body: (c, d) => (
      <g stroke={d} strokeWidth={2.5}>
        <ellipse cx={50} cy={56} rx={46} ry={12} fill="none" stroke={shade(c, 60)} strokeWidth={5} transform="rotate(-14 50 56)" />
        <circle cx={50} cy={52} r={32} fill={c} />
        <path d="M4 56 A46 12 0 0 0 96 56" fill="none" stroke={shade(c, 60)} strokeWidth={5} transform="rotate(-14 50 56)" />
      </g>
    ),
  },
};

function Eyes({ s }: { s: ShapeDef }) {
  const { ey, ex } = s;
  if (s.eyes === 'alien') {
    return (
      <g>
        <ellipse cx={50 - ex} cy={ey} rx={9} ry={13} fill="#0b0614" transform={`rotate(25 ${50 - ex} ${ey})`} />
        <ellipse cx={50 + ex} cy={ey} rx={9} ry={13} fill="#0b0614" transform={`rotate(-25 ${50 + ex} ${ey})`} />
        <circle cx={50 - ex + 2} cy={ey - 5} r={2.5} fill="#fff" />
        <circle cx={50 + ex - 2} cy={ey - 5} r={2.5} fill="#fff" />
      </g>
    );
  }
  const r = s.eyes === 'frog' ? 7 : 5;
  return (
    <g>
      {[-1, 1].map((k) => (
        <g key={k}>
          <circle cx={50 + k * ex} cy={ey} r={r + 2} fill="#fff" />
          <circle cx={50 + k * ex + 1} cy={ey + 1} r={r - 1} fill="#0b0614" />
          <circle cx={50 + k * ex + 2.5} cy={ey - 1.5} r={1.6} fill="#fff" />
        </g>
      ))}
      {/* (joues retirées : rendu plus sobre) */}
      {false && (
        <>
          <ellipse cx={50 - ex - 7} cy={ey + 9} rx={4} ry={2.5} fill="#ff7ab8" opacity={0.6} />
          <ellipse cx={50 + ex + 7} cy={ey + 9} rx={4} ry={2.5} fill="#ff7ab8" opacity={0.6} />
        </>
      )}
    </g>
  );
}

function AccessoryLayer({ a, s }: { a: Accessory; s: ShapeDef }) {
  const { ey, ex, top } = s;
  switch (a) {
    case 'lunettes':
      return (
        <g>
          <rect x={50 - ex - 10} y={ey - 7} width={18} height={13} rx={5} fill="#0b0614" stroke="#3ccf86" strokeWidth={1.5} />
          <rect x={50 + ex - 8} y={ey - 7} width={18} height={13} rx={5} fill="#0b0614" stroke="#3ccf86" strokeWidth={1.5} />
          <path d={`M${50 - ex + 8} ${ey - 3} L${50 + ex - 8} ${ey - 3}`} stroke="#3ccf86" strokeWidth={2} />
          <path d={`M${50 - ex - 6} ${ey - 4} l5 -2`} stroke="#fff" strokeWidth={1.5} opacity={0.7} />
        </g>
      );
    case 'bob':
      return (
        <g stroke="#0b0614" strokeWidth={2}>
          <ellipse cx={50} cy={top + 6} rx={36} ry={7} fill="#facc15" />
          <path d={`M30 ${top + 6} Q30 ${top - 14} 50 ${top - 14} Q70 ${top - 14} 70 ${top + 6} Z`} fill="#facc15" />
          <path d={`M30 ${top + 1} L70 ${top + 1}`} stroke="#22c55e" strokeWidth={3} />
        </g>
      );
    case 'couronne':
      return (
        <g stroke="#a16207" strokeWidth={1.8} strokeLinejoin="round">
          <polygon points={`30,${top + 4} 30,${top - 14} 40,${top - 4} 50,${top - 18} 60,${top - 4} 70,${top - 14} 70,${top + 4}`} fill="#facc15" />
          <circle cx={50} cy={top - 3} r={3} fill="#f43f5e" />
        </g>
      );
    case 'casque':
      return (
        <g>
          <path d={`M14 ${ey + 4} C14 ${top - 18} 86 ${top - 18} 86 ${ey + 4}`} fill="none" stroke="#1e1b4b" strokeWidth={6} />
          <rect x={6} y={ey - 6} width={14} height={22} rx={6} fill="#22d3ee" stroke="#1e1b4b" strokeWidth={2} />
          <rect x={80} y={ey - 6} width={14} height={22} rx={6} fill="#22d3ee" stroke="#1e1b4b" strokeWidth={2} />
        </g>
      );
    case 'bonnet':
      return (
        <g stroke="#0b0614" strokeWidth={1.5}>
          <path d={`M24 ${top + 8} Q24 ${top - 22} 50 ${top - 22} Q76 ${top - 22} 76 ${top + 8} Z`} fill="#22c55e" />
          <path d={`M26 ${top - 2} L74 ${top - 2} L76 ${top + 8} L24 ${top + 8} Z`} fill="#ef4444" />
          <path d={`M30 ${top - 12} L70 ${top - 12} L74 ${top - 2} L26 ${top - 2} Z`} fill="#facc15" />
        </g>
      );
    case 'aureole':
      return <ellipse cx={50} cy={top - 10} rx={22} ry={5} fill="none" stroke="#e8e8e8" strokeWidth={3} />;
    case 'fleur':
      return (
        <g transform={`translate(72 ${top + 2})`}>
          {[0, 72, 144, 216, 288].map((r) => (
            <ellipse key={r} cx={0} cy={-7} rx={5} ry={8} fill="#f9a8d4" stroke="#be185d" strokeWidth={1} transform={`rotate(${r})`} />
          ))}
          <circle r={4.5} fill="#facc15" />
        </g>
      );
    case 'moustache':
      return (
        <path d={`M50 ${ey + 12} C44 ${ey + 6} 32 ${ey + 8} 30 ${ey + 16} C38 ${ey + 13} 44 ${ey + 16} 50 ${ey + 14} C56 ${ey + 16} 62 ${ey + 13} 70 ${ey + 16} C68 ${ey + 8} 56 ${ey + 6} 50 ${ey + 12} Z`}
          fill="#3b2412" />
      );
    case 'sorcier':
      return (
        <g stroke="#0b0614" strokeWidth={1.8} strokeLinejoin="round">
          <ellipse cx={50} cy={top + 5} rx={34} ry={6} fill="#4c1d95" />
          <path d={`M32 ${top + 4} L56 ${top - 34} L68 ${top + 4} Z`} fill="#6d28d9" />
          <text x={52} y={top - 4} fontSize={10} textAnchor="middle" stroke="none">⭐</text>
        </g>
      );
    case 'antennes':
      return (
        <g stroke="#0b0614" strokeWidth={2.5}>
          <path d={`M40 ${top + 6} L30 ${top - 16}`} />
          <path d={`M60 ${top + 6} L70 ${top - 16}`} />
          <circle cx={30} cy={top - 18} r={5} fill="#5cff9d" />
          <circle cx={70} cy={top - 18} r={5} fill="#5cff9d" />
        </g>
      );
    default:
      return null;
  }
}

interface Props {
  profile: Pick<Profile, 'shape' | 'color' | 'accessory'>;
  size?: number;
  className?: string;
  glow?: boolean;
}

export function Pawn({ profile, size = 64, className }: Props) {
  const s = SHAPES[profile.shape] ?? SHAPES.feuille;
  const c = profile.color;
  const d = shade(c, -90);
  return (
    <svg viewBox="-6 -26 112 126" width={size} height={size} className={className}
      aria-hidden>
      {s.body(c, d)}
      {s.eyes !== 'none' && <Eyes s={s} />}
      <AccessoryLayer a={profile.accessory} s={s} />
    </svg>
  );
}
