/**
 * Illustrations des cartes Sativa : « Herbert », une mascotte feuille aux yeux
 * rouges, dans une scène par carte. Dessin vectoriel trait noir sur papier
 * crème (voir PlayingCard). L'id `art` vient de server/data/sativa.ts.
 */
import type { ReactNode } from 'react';

const INK = '#161616';
const G = '#3ccf86';
const DG = '#1f8f5a';
const PAPER = '#f4efe3';
const RED = '#e0605f';
const PINK = '#f3a5a5';
const GOLD = '#d9b44a';

type Eyes = 'stoned' | 'closed' | 'wide' | 'x' | 'wink' | 'hearts' | 'shades' | 'patch' | 'blind' | 'robot' | 'squint' | 'cross' | 'three';
type Mouth = 'smile' | 'o' | 'grin' | 'puff' | 'tongue' | 'flat' | 'open' | 'fangs' | 'none';
type Hat = 'captain' | 'chef' | 'crown' | 'cowboy' | 'beret' | 'helmet' | 'cap' | 'fedora' | 'horns' | 'antenna' | 'pirate'
  | 'cat' | 'ninja' | 'viking' | 'grad' | 'bonnet' | 'tophat' | 'alien' | 'messy';
type Legs = 'stand' | 'sit' | 'one' | 'wide' | 'none' | 'walk';
type MouthProp = 'joint' | 'pipe' | 'cigar' | 'double' | 'triple' | 'pacifier';

interface BudProps {
  x?: number; y?: number; s?: number; flip?: boolean; rot?: number;
  eyes?: Eyes; mouth?: Mouth; hat?: Hat; legs?: Legs; prop?: MouthProp;
  hands?: [[number, number], [number, number]];
  body?: string; fat?: number; cheeks?: boolean; beard?: boolean;
  children?: ReactNode; // dessiné dans le repère du personnage (pieds = 0,0)
}

const st = { stroke: INK, strokeWidth: 2.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
const thin = { ...st, strokeWidth: 1.6 };

const leaf = (L: number, w: number) => `M0 0 C${w} ${-L * 0.3} ${w * 0.6} ${-L * 0.8} 0 ${-L} C${-w * 0.6} ${-L * 0.8} ${-w} ${-L * 0.3} 0 0Z`;

function Crown({ small }: { small?: boolean }) {
  const k = small ? 0.6 : 1;
  return (
    <g transform="translate(0 -56)">
      {[[-70, 13], [-36, 19], [0, 24], [36, 19], [70, 13]].map(([a, L]) => (
        <g key={a} transform={`rotate(${a})`}>
          <path d={leaf(L * k, 5 * k)} fill={DG} {...thin} />
          <path d={`M0 0 L0 ${-L * k * 0.85}`} stroke={INK} strokeWidth={0.8} />
        </g>
      ))}
    </g>
  );
}

function EyesG({ e }: { e: Eyes }) {
  const one = (x: number, kind: Eyes) => {
    switch (kind) {
      case 'stoned':
        return (
          <g key={x} transform={`translate(${x} -40)`}>
            <circle r={5.5} fill="#ffe3e3" {...thin} />
            <path d="M-3.5 1.5 L-1.5 0.5 M3.5 2 L1.8 0.8" stroke={RED} strokeWidth={0.9} />
            <circle cy={2} r={1.7} fill={INK} />
            <path d="M-5.6 0 A5.6 5.6 0 0 1 5.6 0 Z" fill={G} {...thin} />
          </g>
        );
      case 'closed': return <path key={x} d={`M${x - 4} -40 Q${x} -36.5 ${x + 4} -40`} fill="none" {...st} />;
      case 'squint': return <path key={x} d={`M${x - 4.5} -40 L${x + 4.5} -40.5`} fill="none" {...st} />;
      case 'wide':
        return <g key={x}><circle cx={x} cy={-40} r={6} fill="#fff" {...thin} /><circle cx={x + 0.8} cy={-39.5} r={2.6} fill={INK} /></g>;
      case 'cross':
        return <g key={x}><circle cx={x} cy={-40} r={5.5} fill="#fff" {...thin} /><circle cx={x > 0 ? x - 2.6 : x + 2.6} cy={-40} r={2.2} fill={INK} /></g>;
      case 'x': return <path key={x} d={`M${x - 3.5} -43.5 L${x + 3.5} -36.5 M${x + 3.5} -43.5 L${x - 3.5} -36.5`} {...st} />;
      case 'hearts':
        return <path key={x} transform={`translate(${x} -41)`} d="M0 4 C-7 -1 -4 -6 0 -2.5 C4 -6 7 -1 0 4Z" fill={RED} {...thin} />;
      case 'robot': return <rect key={x} x={x - 4.5} y={-44} width={9} height={7} fill="#fff" {...thin} />;
      default: return null;
    }
  };
  if (e === 'wink') return <>{one(-7, 'closed')}{one(7, 'stoned')}</>;
  if (e === 'shades') {
    return (
      <g>
        <path d="M-14 -43 H14" {...st} />
        <path d="M-13 -43 h10 v3 a5 5 0 0 1 -10 0Z M3 -43 h10 v3 a5 5 0 0 1 -10 0Z" fill={INK} {...thin} />
      </g>
    );
  }
  if (e === 'patch') {
    return <g>{one(7, 'stoned')}<path d="M-18 -47 L14 -33" stroke={INK} strokeWidth={1.4} /><ellipse cx={-7} cy={-40} rx={6} ry={5} fill={INK} /></g>;
  }
  if (e === 'blind') return <rect x={-20} y={-45} width={40} height={9} rx={3} fill={INK} />;
  if (e === 'three') return <>{one(-8, 'stoned')}{one(8, 'stoned')}<g transform="translate(0 -9)">{one(0, 'wide')}</g></>;
  return <>{one(-7, e)}{one(7, e)}</>;
}

function MouthG({ m }: { m: Mouth }) {
  switch (m) {
    case 'smile': return <path d="M-6 -29 Q0 -24 6 -29" fill="none" {...st} />;
    case 'o': return <ellipse cx={0} cy={-27} rx={3} ry={3.5} fill={INK} />;
    case 'grin': return <path d="M-8 -30 Q0 -20 8 -30 Z" fill="#fff" {...thin} />;
    case 'puff': return <g><path d="M-3 -28 h6" {...st} /><circle cx={-12} cy={-29} r={5} fill={PINK} opacity={0.8} /><circle cx={12} cy={-29} r={5} fill={PINK} opacity={0.8} /></g>;
    case 'tongue': return <g><path d="M-6 -30 Q0 -25 6 -30" fill="none" {...st} /><path d="M-2 -28 q2 7 5 0" fill={PINK} {...thin} /></g>;
    case 'flat': return <path d="M-5 -28 h10" {...st} />;
    case 'open': return <ellipse cx={0} cy={-26} rx={4.5} ry={6} fill={INK} />;
    case 'fangs': return <g><path d="M-7 -30 Q0 -25 7 -30" fill="none" {...st} /><path d="M-4 -28.5 l1.2 4 1.2 -3.6 M1.6 -28 l1.2 3.6 1.2 -4" fill="#fff" {...thin} /></g>;
    default: return null;
  }
}

function Joint({ x = 0, y = 0, rot = -12, len = 20 }: { x?: number; y?: number; rot?: number; len?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <path d={`M0 -1.6 L${len} -2.6 L${len} 2.6 L0 1.6Z`} fill="#fff" {...thin} />
      <circle cx={len + 1} cy={0} r={2.6} fill={RED} {...thin} />
      <path d={`M${len + 1} -4 q-4 -6 1 -11 q5 -5 0 -11`} fill="none" stroke={INK} strokeWidth={1.2} strokeLinecap="round" opacity={0.6} />
    </g>
  );
}

function MouthPropG({ p }: { p: MouthProp }) {
  switch (p) {
    case 'joint': return <Joint x={4} y={-27} />;
    case 'double': return <><Joint x={3} y={-28} rot={-24} /><Joint x={3} y={-26} rot={6} /></>;
    case 'triple': return <><Joint x={3} y={-28} rot={-34} len={17} /><Joint x={3} y={-27} rot={-8} len={19} /><Joint x={3} y={-26} rot={18} len={17} /></>;
    case 'pipe':
      return <g><path d="M3 -27 L20 -24" stroke={INK} strokeWidth={3} strokeLinecap="round" /><path d="M17 -30 h9 v8 q-4.5 5 -9 0Z" fill="#7a4b2a" {...thin} /><path d="M22 -33 q-3 -5 1 -9" fill="none" stroke={INK} strokeWidth={1.2} opacity={0.6} /></g>;
    case 'cigar':
      return <g><rect x={3} y={-30} width={22} height={6} rx={3} fill="#7a4b2a" {...thin} /><rect x={8} y={-30} width={4} height={6} fill={RED} opacity={0.8} /><circle cx={26} cy={-27} r={2.4} fill={RED} {...thin} /></g>;
    case 'pacifier': return <g><circle cx={0} cy={-27} r={5} fill={PINK} {...thin} /><circle cx={0} cy={-27} r={2.6} fill="none" {...thin} /></g>;
    default: return null;
  }
}

function HatG({ h }: { h: Hat }) {
  switch (h) {
    case 'captain': return <g><path d="M-22 -55 Q0 -76 22 -55 Z" fill="#fff" {...st} /><rect x={-24} y={-57} width={48} height={6} rx={3} fill={INK} /><circle cx={0} cy={-63} r={3} fill={GOLD} {...thin} /></g>;
    case 'chef': return <g><rect x={-14} y={-66} width={28} height={12} fill="#fff" {...st} /><path d="M-16 -66 c-10 -2 -8 -18 4 -14 c2 -10 22 -10 24 0 c12 -4 14 12 4 14Z" fill="#fff" {...st} /></g>;
    case 'crown': return <path d="M-16 -54 L-18 -72 L-8 -62 L0 -76 L8 -62 L18 -72 L16 -54 Z" fill={GOLD} {...st} />;
    case 'cowboy': return <g><path d="M-30 -55 Q0 -48 30 -55 Q22 -52 18 -56 Q14 -76 0 -72 Q-14 -76 -18 -56 Q-22 -52 -30 -55Z" fill="#a0703f" {...st} /><path d="M-17 -58 Q0 -55 17 -58" stroke={INK} strokeWidth={3} /></g>;
    case 'beret': return <g><ellipse cx={4} cy={-58} rx={20} ry={7} fill={INK} /><path d="M4 -65 v-4" {...st} /></g>;
    case 'helmet': return <g><circle cx={0} cy={-40} r={30} fill="#dff3ff" opacity={0.35} {...st} /><path d="M-18 -60 a26 26 0 0 1 14 -8" stroke="#fff" strokeWidth={3} strokeLinecap="round" /></g>;
    case 'cap': return <g><path d="M-18 -55 Q0 -74 18 -55 Z" fill={DG} {...st} /><path d="M-18 -55 L-32 -52" stroke={INK} strokeWidth={4} strokeLinecap="round" /></g>;
    case 'fedora': return <g><path d="M-28 -55 Q0 -50 28 -55" fill="none" stroke={INK} strokeWidth={4} strokeLinecap="round" /><path d="M-16 -56 Q-14 -74 0 -68 Q14 -74 16 -56Z" fill={INK} /><rect x={-16} y={-60} width={32} height={3} fill={RED} /></g>;
    case 'horns': return <g><path d="M-12 -56 q-10 -6 -6 -18 q4 8 12 12Z M12 -56 q10 -6 6 -18 q-4 8 -12 12Z" fill="#fff" {...thin} /></g>;
    case 'antenna': return <g><path d="M-8 -57 l-6 -14 M8 -57 l6 -14" {...st} /><circle cx={-14} cy={-72} r={3} fill={RED} {...thin} /><circle cx={14} cy={-72} r={3} fill={RED} {...thin} /></g>;
    case 'alien': return <g><path d="M-8 -57 q-8 -12 -14 -14 M8 -57 q8 -12 14 -14" fill="none" {...st} /><circle cx={-22} cy={-71} r={3.5} fill={G} {...thin} /><circle cx={22} cy={-71} r={3.5} fill={G} {...thin} /></g>;
    case 'pirate': return <g><path d="M-26 -54 Q-14 -76 0 -70 Q14 -76 26 -54 Q0 -60 -26 -54Z" fill={INK} /><path d="M-4 -64 l8 0 M-2 -66 l4 4 M2 -66 l-4 4" stroke="#fff" strokeWidth={1.4} /></g>;
    case 'cat': return <g><path d="M-16 -50 L-14 -68 L-4 -56Z M16 -50 L14 -68 L4 -56Z" fill={G} {...st} /><path d="M-12 -30 l-12 -2 M-12 -28 l-12 2 M12 -30 l12 -2 M12 -28 l12 2" stroke={INK} strokeWidth={1} /></g>;
    case 'ninja': return <g><rect x={-21} y={-48} width={42} height={18} rx={4} fill={INK} /><path d="M20 -42 l12 -6 M20 -38 l12 2" stroke={INK} strokeWidth={3} strokeLinecap="round" /></g>;
    case 'viking': return <g><path d="M-18 -54 a18 14 0 0 1 36 0Z" fill="#b7b7b7" {...st} /><path d="M-17 -58 q-12 -2 -12 -16 q6 8 12 8Z M17 -58 q12 -2 12 -16 q-6 8 -12 8Z" fill="#fff" {...thin} /></g>;
    case 'grad': return <g><path d="M-24 -62 L0 -70 L24 -62 L0 -54Z" fill={INK} /><rect x={-12} y={-60} width={24} height={6} fill={INK} /><path d="M18 -62 v12" stroke={GOLD} strokeWidth={1.6} /></g>;
    case 'bonnet': return <g><path d="M-21 -40 Q-22 -64 0 -66 Q22 -64 21 -40" fill="#fff" {...st} /><path d="M-18 -38 l-6 10 M18 -38 l6 10" stroke={PINK} strokeWidth={2} /></g>;
    case 'tophat': return <g><rect x={-14} y={-82} width={28} height={26} fill={INK} /><path d="M-22 -56 h44" stroke={INK} strokeWidth={4} strokeLinecap="round" /><rect x={-14} y={-62} width={28} height={4} fill={RED} /></g>;
    case 'messy': return <path d="M-14 -56 l-6 -6 M-6 -58 l-2 -10 M4 -58 l4 -9 M12 -56 l8 -4" {...st} />;
    default: return null;
  }
}

function Legs({ l }: { l: Legs }) {
  switch (l) {
    case 'stand': return <g><path d="M-8 -12 L-10 0 M8 -12 L10 0" {...st} /><ellipse cx={-12} cy={0} rx={6} ry={2.8} fill={INK} /><ellipse cx={12} cy={0} rx={6} ry={2.8} fill={INK} /></g>;
    case 'walk': return <g><path d="M-6 -12 L-14 0 M8 -12 L14 -2" {...st} /><ellipse cx={-16} cy={0} rx={6} ry={2.8} fill={INK} /><ellipse cx={17} cy={-2} rx={6} ry={2.8} fill={INK} transform="rotate(-15 17 -2)" /></g>;
    case 'sit': return <g><path d="M-10 -10 Q-20 -4 -6 -2 M10 -10 Q20 -4 6 -2" fill="none" {...st} /></g>;
    case 'one': return <g><path d="M-6 -12 L-6 0 M8 -12 L18 -18 L8 -22" fill="none" {...st} /><ellipse cx={-8} cy={0} rx={6} ry={2.8} fill={INK} /></g>;
    case 'wide': return <g><path d="M-10 -12 L-22 -6 L-24 0 M10 -12 L22 -6 L24 0" fill="none" {...st} /><ellipse cx={-26} cy={0} rx={6} ry={2.8} fill={INK} /><ellipse cx={26} cy={0} rx={6} ry={2.8} fill={INK} /></g>;
    default: return null;
  }
}

function Bud({
  x = 100, y = 128, s = 1, flip, rot = 0, eyes = 'stoned', mouth = 'smile', hat, legs = 'stand', prop,
  hands = [[-26, -20], [26, -20]], body = G, fat = 1, cheeks, beard, children,
}: BudProps) {
  const arm = ([hx, hy]: [number, number], side: number) => {
    const sx = 16 * side * fat;
    return (
      <g key={side}>
        <path d={`M${sx} -32 Q${(sx + hx) / 2 + side * 4} ${(hy - 32) / 2 - 2} ${hx} ${hy}`} fill="none" {...st} />
        <circle cx={hx} cy={hy} r={3.6} fill={body} {...thin} />
      </g>
    );
  };
  const w = 19 * fat;
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${flip ? -s : s} ${s})`}>
      <Legs l={legs} />
      <Crown small={!!hat && hat !== 'helmet' && hat !== 'ninja' && hat !== 'cat'} />
      <path d={`M${-w} -14 C${-w - 4} -40 ${-w + 5} -58 0 -58 C${w - 5} -58 ${w + 4} -40 ${w} -14 Q0 -6 ${-w} -14Z`} fill={body} {...st} />
      {hat === 'ninja' && <HatG h="ninja" />}
      <EyesG e={eyes} />
      {beard && <path d="M-12 -30 Q-14 -6 0 2 Q14 -6 12 -30 Q0 -22 -12 -30Z" fill="#fff" {...thin} />}
      {!beard && <MouthG m={mouth} />}
      {cheeks && <><circle cx={-13} cy={-32} r={3.5} fill={PINK} opacity={0.7} /><circle cx={13} cy={-32} r={3.5} fill={PINK} opacity={0.7} /></>}
      {prop && <MouthPropG p={prop} />}
      {hat && hat !== 'ninja' && <HatG h={hat} />}
      {arm(hands[0], -1)}
      {arm(hands[1], 1)}
      {children}
    </g>
  );
}

// ───────────── petits éléments de décor ─────────────

const Cloud = ({ x, y, s = 1, o = 1 }: { x: number; y: number; s?: number; o?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} opacity={o}>
    <path d="M-16 6 a8 8 0 0 1 2 -15 a10 10 0 0 1 18 -4 a9 9 0 0 1 14 9 a7 7 0 0 1 -2 10Z" fill="#fff" {...thin} />
  </g>
);
const Ring = ({ x, y, r = 8 }: { x: number; y: number; r?: number }) => (
  <ellipse cx={x} cy={y} rx={r} ry={r * 0.55} fill="none" stroke="#8a8a8a" strokeWidth={3} />
);
const Txt = ({ x, y, t, size = 16, rot = 0, fill = INK }: { x: number; y: number; t: string; size?: number; rot?: number; fill?: string }) => (
  <text x={x} y={y} transform={`rotate(${rot} ${x} ${y})`} textAnchor="middle" fontSize={size} fill={fill}
    fontFamily="'Cormorant Garamond', Georgia, serif" fontWeight={700} fontStyle="italic">{t}</text>
);
const Star = ({ x, y, r = 5, fill = GOLD }: { x: number; y: number; r?: number; fill?: string }) => (
  <path transform={`translate(${x} ${y}) scale(${r / 5})`} d="M0 -5 L1.5 -1.5 L5 0 L1.5 1.5 L0 5 L-1.5 1.5 L-5 0 L-1.5 -1.5Z" fill={fill} stroke={INK} strokeWidth={0.8} />
);
const Heart = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <path transform={`translate(${x} ${y}) scale(${s})`} d="M0 5 C-9 -1 -5 -8 0 -3 C5 -8 9 -1 0 5Z" fill={RED} {...thin} />
);
const Note = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}><path d="M0 0 V-14 L8 -16 V-2" fill="none" {...thin} /><ellipse cx={-2} cy={0} rx={3} ry={2.2} fill={INK} /><ellipse cx={6} cy={-2} rx={3} ry={2.2} fill={INK} /></g>
);
const Ground = ({ y = 129 }: { y?: number }) => <path d={`M18 ${y} H182`} stroke={INK} strokeWidth={1.2} opacity={0.35} />;
const Lines = ({ x, y, n = 3, len = 16 }: { x: number; y: number; n?: number; len?: number }) => (
  <g>{Array.from({ length: n }, (_, i) => <path key={i} d={`M${x} ${y + i * 7} h${len}`} stroke={INK} strokeWidth={1.4} strokeLinecap="round" opacity={0.6} />)}</g>
);
const Hand = ({ x, y, rot = 0 }: { x: number; y: number; rot?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot})`}><path d="M0 0 H-26" stroke={INK} strokeWidth={9} strokeLinecap="round" /><path d="M0 0 H-26" stroke="#e9c9a8" strokeWidth={6} strokeLinecap="round" /><circle r={5} fill="#e9c9a8" {...thin} /></g>
);
const Zzz = ({ x, y }: { x: number; y: number }) => <g><Txt x={x} y={y} t="z" size={12} /><Txt x={x + 8} y={y - 9} t="z" size={15} /><Txt x={x + 18} y={y - 20} t="Z" size={19} /></g>;

// ───────────── scènes ─────────────

const SCENES: Record<string, () => ReactNode> = {
  bang: () => <>
    <Ground />
    <g {...st}><path d="M120 128 h28 l-4 -18 h-20Z" fill="#dff3ff" /><rect x={128} y={44} width={12} height={68} fill="#dff3ff" /><path d="M128 100 l-12 -10 l-4 4" fill="none" /></g>
    {[[134, 120], [130, 114], [138, 108], [134, 98]].map(([cx, cy], i) => <circle key={i} cx={cx} cy={cy} r={2.4} fill="#fff" {...thin} />)}
    <Bud x={80} eyes="wide" mouth="o" hands={[[34, -60], [36, -40]]} cheeks />
    <Cloud x={150} y={34} s={1.2} /><Txt x={168} y={70} t="bloub" size={14} rot={-8} />
  </>,
  capitaine: () => <>
    <path d="M10 124 q15 -8 30 0 t30 0 t30 0 t30 0 t30 0 t30 0" fill="none" stroke="#5aa0c8" strokeWidth={3} />
    <Bud hat="captain" prop="pipe" eyes="wink" legs="none" y={120} hands={[[-24, -14], [30, -26]]} />
    <path d="M150 34 q5 -5 10 0 q5 -5 10 0" fill="none" {...thin} /><path d="M30 44 q4 -4 8 0 q4 -4 8 0" fill="none" {...thin} />
  </>,
  turbo: () => <>
    <Ground /><Lines x={22} y={70} n={4} len={30} />
    <Bud eyes="wide" mouth="o" hands={[[8, -30], [16, -27]]} hat="messy"><Joint x={22} y={-28} rot={0} len={16} /></Bud>
    <Txt x={160} y={50} t="VROUM" size={22} rot={-10} />
  </>,
  sousou: () => <>
    <Ground />
    <Bud x={62} eyes="closed" mouth="o" hands={[[20, -30], [-24, -18]]} />
    <Bud x={138} flip eyes="stoned" mouth="o" hands={[[20, -30], [-24, -18]]} />
    <Cloud x={100} y={96} s={0.8} /><Heart x={92} y={42} s={1.1} /><Heart x={110} y={30} s={0.8} />
  </>,
  apnee: () => <>
    <Ground />
    <Bud eyes="wide" mouth="puff" hands={[[-30, -40], [30, -40]]} body="#58d898" fat={1.15}>
      <path d="M22 -50 q3 6 0 8 q-3 -2 0 -8Z" fill="#9fd3f0" {...thin} />
    </Bud>
    <Txt x={160} y={70} t="5" size={44} /><Txt x={40} y={60} t="…4" size={18} />
  </>,
  voeu: () => <>
    <Ground />
    <Bud eyes="closed" mouth="smile" hands={[[-4, -26], [4, -26]]} prop="joint" />
    <path d="M150 20 l30 -8" stroke={INK} strokeWidth={1} strokeDasharray="3 3" /><Star x={150} y={22} r={8} />
    <Star x={40} y={34} r={4} /><Star x={58} y={18} r={3} />
  </>,
  zen: () => <>
    <Ground />
    <Bud eyes="closed" mouth="smile" legs="sit" y={124} hands={[[-26, -8], [26, -8]]} />
    <Txt x={40} y={60} t="ommm" size={16} /><Cloud x={160} y={40} s={0.8} o={0.8} />
  </>,
  dragon: () => <>
    <Ground />
    <Bud hat="horns" eyes="stoned" mouth="grin" hands={[[-28, -34], [28, -34]]} />
    <Cloud x={60} y={80} s={1} /><Cloud x={142} y={80} s={1} /><Txt x={100} y={28} t="ROAAAR" size={22} />
  </>,
  ronds: () => <>
    <Ground />
    <Bud x={70} eyes="stoned" mouth="o" hands={[[-24, -18], [26, -22]]} />
    <Ring x={104} y={92} r={7} /><Ring x={124} y={72} r={10} /><Ring x={150} y={48} r={14} />
  </>,
  double: () => <>
    <Ground /><Bud eyes="wide" mouth="puff" prop="double" hands={[[-26, -20], [22, -26]]} />
    <Txt x={44} y={50} t="×2" size={26} />
  </>,
  sage: () => <>
    <Ground />
    <Bud beard eyes="closed" hands={[[-26, -20], [28, -36]]}>
      <path d="M30 -60 L34 2" stroke="#7a4b2a" strokeWidth={4} strokeLinecap="round" />
    </Bud>
    <Txt x={44} y={50} t="Hmmm…" size={18} /><Cloud x={160} y={36} s={0.7} />
  </>,
  gauche: () => <>
    <Ground />
    <Bud eyes="cross" mouth="flat" hands={[[-30, -44], [12, -8]]}><Joint x={-34} y={-48} rot={-70} len={14} /></Bud>
    <Txt x={150} y={52} t="?!" size={30} />
  </>,
  toast: () => <>
    <Ground />
    <Bud eyes="stoned" mouth="grin" prop="joint" hands={[[-24, -20], [30, -48]]}>
      <path d="M26 -62 h10 l-2 10 a3 3 0 0 1 -6 0Z M31 -50 v8 M27 -42 h8" fill="#fff" {...thin} />
    </Bud>
    <Txt x={154} y={44} t="Santé !" size={20} rot={-8} />
  </>,
  ralenti: () => <>
    <Ground />
    <g opacity={0.18}><Bud x={64} eyes="shades" /></g><g opacity={0.35}><Bud x={82} eyes="shades" /></g>
    <Bud x={100} eyes="shades" prop="joint" mouth="flat" />
    <Txt x={160} y={44} t="sloooow" size={16} />
  </>,
  cascade: () => <>
    <Ground />
    {[30, 75, 120, 165].map((x, i) => <Bud key={x} x={x} s={0.6} eyes={i % 2 ? 'closed' : 'stoned'} prop={i === 1 ? 'joint' : undefined} />)}
    <path d="M40 40 Q100 10 160 40" fill="none" stroke={INK} strokeWidth={1.4} strokeDasharray="4 4" />
    <path d="M160 40 l-8 -2 l3 7Z" fill={INK} />
  </>,
  chuchote: () => <>
    <Ground />
    <Bud x={66} eyes="wink" mouth="o" hands={[[18, -30], [-24, -18]]} />
    <Bud x={134} flip eyes="wide" mouth="smile" />
    <Txt x={100} y={50} t="psst…" size={16} />
  </>,
  flamant: () => <>
    <Ground />
    <Bud eyes="wide" mouth="flat" legs="one" hands={[[-44, -40], [44, -40]]} prop="joint" />
    <path d="M44 70 q-6 6 0 12 M156 70 q6 6 0 12" fill="none" {...thin} />
  </>,
  micro: () => <>
    <Ground />
    <Bud x={70} eyes="stoned" prop="joint" mouth="flat" />
    <Bud x={145} s={0.75} flip eyes="wide" mouth="open" hands={[[20, -30], [-24, -18]]}>
      <path d="M22 -30 l-4 -8" stroke={INK} strokeWidth={3} /><circle cx={17} cy={-40} r={4} fill={INK} />
    </Bud>
    <Txt x={150} y={30} t="GOOOAL" size={16} rot={-6} />
  </>,
  miroir: () => <>
    <Ground /><path d="M100 20 V128" stroke={INK} strokeDasharray="4 4" strokeWidth={1.2} />
    <Bud x={60} eyes="stoned" prop="joint" mouth="smile" />
    <Bud x={140} flip eyes="stoned" prop="joint" mouth="smile" />
  </>,
  astronaute: () => <>
    <Star x={30} y={30} r={4} fill="#fff" /><Star x={170} y={20} r={3} fill="#fff" /><Star x={150} y={110} r={4} fill="#fff" />
    <circle cx={160} cy={50} r={14} fill="#c9b6e8" {...st} /><ellipse cx={160} cy={50} rx={24} ry={5} fill="none" {...thin} />
    <Bud y={116} rot={-15} hat="helmet" legs="stand" eyes="wide" mouth="o" hands={[[-30, -10], [30, -44]]}><Cloud x={8} y={-60} s={0.4} /></Bud>
  </>,
  massage: () => <>
    <Ground />
    <Bud eyes="closed" mouth="puff" />
    <Hand x={64} y={86} rot={20} /><Hand x={136} y={86} rot={160} />
    <Txt x={40} y={40} t="8…" size={26} />
  </>,
  chef: () => <>
    <Ground />
    <Bud hat="chef" eyes="stoned" mouth="tongue" hands={[[-26, -24], [30, -40]]}>
      <path d="M30 -40 l12 -16 M38 -60 h10 v8 h-10Z" fill="#b7b7b7" {...thin} />
    </Bud>
    <path d="M150 110 L176 96 L178 126Z" fill="#f2c26b" {...st} /><circle cx={166} cy={110} r={3} fill={RED} />
  </>,
  rap: () => <>
    <Ground />
    <Bud hat="cap" eyes="shades" mouth="open" hands={[[18, -30], [-30, -46]]}>
      <path d="M18 -30 l-3 -10" stroke={INK} strokeWidth={3} /><circle cx={14} cy={-42} r={4.5} fill={INK} />
    </Bud>
    <Note x={150} y={50} /><Note x={168} y={80} /><Txt x={40} y={46} t="YO" size={26} />
  </>,
  statue: () => <>
    <rect x={70} y={112} width={60} height={18} fill="#d8d3c6" {...st} />
    <Bud y={112} body="#c9c9c9" eyes="closed" mouth="flat" hands={[[-26, -44], [26, -18]]}>
      <path d="M-4 -78 q6 -8 12 0 l4 -2 l-2 4 q-6 4 -14 -2Z" fill="#fff" {...thin} />
    </Bud>
  </>,
  coeur: () => <>
    <Ground />
    <Bud eyes="hearts" mouth="grin" prop="joint" hands={[[-26, -40], [24, -20]]} />
    <Heart x={50} y={50} s={1.6} /><Heart x={150} y={40} s={1.2} /><Heart x={160} y={84} s={0.9} /><Heart x={40} y={92} s={0.8} />
  </>,
  hotbox: () => <>
    <Ground />
    <Bud eyes="wide" mouth="o" hands={[[-8, -16], [8, -16]]}><Cloud x={0} y={-12} s={0.7} /></Bud>
    <Txt x={160} y={50} t="hop !" size={18} />
  </>,
  parrain: () => <>
    <Ground />
    <Bud hat="fedora" eyes="shades" prop="cigar" mouth="flat" hands={[[-26, -20], [26, -20]]} />
    <Txt x={160} y={44} t="Capisce ?" size={16} />
  </>,
  tortue: () => <>
    <Ground y={118} />
    <Bud x={110} y={110} rot={-90} eyes="closed" mouth="smile" legs="stand" />
    <Cloud x={70} y={56} s={0.7} /><Cloud x={64} y={30} s={0.5} o={0.7} />
  </>,
  robot: () => <>
    <Ground />
    <Bud hat="antenna" eyes="robot" mouth="flat" body="#9fe3c0" hands={[[-30, -12], [30, -40]]}>
      <circle cx={-10} cy={-18} r={1.6} fill={INK} /><circle cx={10} cy={-18} r={1.6} fill={INK} />
    </Bud>
    <Txt x={156} y={44} t="BIP BOUP" size={15} />
  </>,
  duo: () => <>
    <Ground />
    <Bud x={70} eyes="stoned" prop="joint" hands={[[-24, -18], [28, -18]]} />
    <Bud x={130} eyes="closed" prop="joint" flip hands={[[-24, -18], [28, -18]]} />
    <Heart x={100} y={40} />
  </>,
  triple: () => <>
    <Ground /><Bud eyes="x" mouth="puff" prop="triple" />
    <Txt x={36} y={40} t="1" size={20} /><Txt x={36} y={66} t="2" size={20} /><Txt x={36} y={92} t="3" size={20} />
  </>,
  poete: () => <>
    <Ground />
    <Bud hat="beret" eyes="closed" mouth="smile" hands={[[-24, -20], [30, -44]]}>
      <path d="M30 -44 q14 -16 6 -30 q-4 12 -6 30" fill="#fff" {...thin} />
    </Bud>
    <path d="M140 40 h40 M140 50 h34 M140 60 h38" stroke={INK} strokeWidth={1.2} opacity={0.5} />
  </>,
  meteo: () => <>
    <Ground />
    <Bud eyes="stoned" mouth="grin" hands={[[-24, -20], [40, -60]]} prop="joint">
      <path d="M40 -60 l20 -20" stroke={INK} strokeWidth={2} />
    </Bud>
    <Cloud x={150} y={44} s={1} /><path d="M146 56 l-6 12 h6 l-4 12" fill="none" stroke={GOLD} strokeWidth={2.5} />
    <circle cx={44} cy={36} r={10} fill={GOLD} {...thin} />
  </>,
  aveugle: () => <>
    <Ground />
    <Bud x={86} eyes="blind" mouth="o" hands={[[30, -30], [34, -22]]} />
    <Hand x={170} y={96} rot={180} /><Joint x={140} y={94} rot={0} len={16} />
  </>,
  roi: () => <>
    <Ground />
    <path d="M78 70 Q60 110 64 128 H136 Q140 110 122 70Z" fill={RED} opacity={0.85} {...st} />
    <Bud hat="crown" eyes="stoned" mouth="grin" prop="joint" hands={[[-30, -40], [26, -20]]}>
      <path d="M-30 -40 v-24" stroke={GOLD} strokeWidth={3} /><circle cx={-30} cy={-66} r={4} fill={GOLD} {...thin} />
    </Bud>
  </>,
  tapis: () => <>
    <path d="M40 112 L150 108 L170 124 L58 128Z" fill={RED} {...st} />
    <path d="M60 118 h90" stroke={GOLD} strokeWidth={2} strokeDasharray="4 3" />
    <Bud y={116} legs="sit" eyes="wide" mouth="grin" hands={[[-30, -40], [30, -40]]} />
    <Lines x={170} y={70} n={3} len={20} />
  </>,
  souvenir: () => <>
    <Ground />
    <Bud x={70} eyes="closed" mouth="smile" />
    <circle cx={110} cy={70} r={3} fill="#fff" {...thin} /><circle cx={120} cy={56} r={5} fill="#fff" {...thin} />
    <ellipse cx={152} cy={36} rx={30} ry={24} fill="#fff" {...st} />
    <Bud x={152} y={52} s={0.4} hat="bonnet" prop="pacifier" mouth="none" eyes="wide" />
  </>,
  trone: () => <>
    <Ground />
    <g {...st}><rect x={112} y={58} width={34} height={32} rx={4} fill="#fff" /><path d="M78 92 h70 q0 22 -26 26 l4 10 h-28 l4 -10 q-24 -4 -24 -26Z" fill="#fff" /></g>
    <Bud x={104} y={102} legs="sit" eyes="stoned" prop="joint" hands={[[-30, -30], [-10, -30]]}>
      <rect x={-46} y={-52} width={34} height={28} fill="#fff" {...thin} transform="rotate(-8)" />
      <path d="M-42 -44 h24 M-42 -38 h24 M-42 -32 h18" stroke={INK} strokeWidth={1} transform="rotate(-8)" />
    </Bud>
  </>,
  prout: () => <>
    <Ground />
    <Bud x={120} eyes="wink" mouth="grin" hands={[[-24, -30], [26, -20]]} flip />
    <Cloud x={64} y={108} s={1.1} /><Cloud x={42} y={90} s={0.7} o={0.8} />
    <Txt x={60} y={60} t="PROUT !" size={22} rot={-12} />
    <path d="M90 104 l-8 -4 M92 112 l-10 0 M90 120 l-8 4" stroke={INK} strokeWidth={1.4} />
  </>,
  pirate: () => <>
    <path d="M10 126 q15 -8 30 0 t30 0 t30 0 t30 0 t30 0 t30 0" fill="none" stroke="#5aa0c8" strokeWidth={3} />
    <Bud y={122} hat="pirate" eyes="patch" mouth="grin" prop="joint" hands={[[-26, -20], [30, -30]]}>
      <path d="M30 -30 q8 0 8 -8 q0 -6 -5 -6" fill="none" stroke="#9a9a9a" strokeWidth={3} strokeLinecap="round" />
    </Bud>
    <Txt x={160} y={44} t="Arrr !" size={22} />
  </>,
  podium: () => <>
    <path d="M60 130 L90 60 H110 L140 130Z" fill="#e7e0cf" {...thin} />
    <Bud y={124} legs="walk" eyes="shades" mouth="flat" prop="joint" hands={[[-20, -24], [24, -14]]} />
    <Star x={30} y={50} r={7} fill="#fff" /><Star x={170} y={40} r={7} fill="#fff" /><Star x={176} y={90} r={5} fill="#fff" />
  </>,
  paparazzi: () => <>
    <Ground />
    <Bud eyes="wink" mouth="grin" prop="joint" hands={[[-30, -46], [24, -14]]} />
    {[[34, 60], [166, 70]].map(([x, y]) => <g key={x}><rect x={x - 12} y={y - 8} width={24} height={16} rx={3} fill={INK} /><circle cx={x} cy={y} r={5} fill="#fff" /><Star x={x} y={y - 18} r={7} fill="#fff" /></g>)}
  </>,
  fusee: () => <>
    <g transform="rotate(-30 100 80)" {...st}>
      <path d="M60 86 h70 q20 -6 0 -12 h-70Z" fill="#fff" /><path d="M60 86 l-10 8 v-28 l10 8" fill={RED} />
      <path d="M50 76 q-18 4 -26 0 q8 -4 26 -4" fill={GOLD} />
    </g>
    <Bud x={104} y={86} s={0.65} legs="sit" eyes="wide" mouth="grin" hands={[[-26, -40], [26, -40]]} />
    <Txt x={40} y={30} t="3… 2… 1…" size={14} />
  </>,
  chat: () => <>
    <Ground /><Bud hat="cat" eyes="stoned" mouth="smile" prop="joint" />
    <Txt x={160} y={44} t="Miaou" size={20} />
  </>,
  grimace: () => <>
    <Ground />
    <Bud eyes="cross" mouth="tongue" hands={[[-16, -32], [16, -32]]} fat={1.1} />
    <Txt x={40} y={44} t="beuh" size={18} />
  </>,
  fantome: () => <>
    <Ground />
    <path d="M60 128 Q58 30 100 26 Q142 30 140 128 l-10 -8 l-10 8 l-10 -8 l-10 8 l-10 -8 l-10 8 l-10 -8Z" fill="#fff" {...st} />
    <ellipse cx={88} cy={64} rx={6} ry={8} fill={INK} /><ellipse cx={112} cy={64} rx={6} ry={8} fill={INK} />
    <Joint x={104} y={88} rot={-10} len={22} />
    <Txt x={166} y={40} t="Hououou" size={14} />
  </>,
  sumo: () => <>
    <Ground />
    <Bud fat={1.45} legs="wide" eyes="squint" mouth="flat" hands={[[-34, -30], [34, -30]]}>
      <path d="M-26 -18 h52 v6 h-52Z M-6 -18 v12 h12 v-12" fill="#fff" {...thin} />
    </Bud>
    <path d="M44 128 l-6 -6 M40 128 l-10 -2 M156 128 l6 -6 M160 128 l10 -2" stroke={INK} strokeWidth={1.4} />
  </>,
  opera: () => <>
    <Ground />
    <Bud hat="viking" eyes="closed" mouth="open" hands={[[-4, -36], [36, -50]]} />
    <Note x={150} y={50} /><Note x={166} y={30} /><Note x={36} y={60} />
  </>,
  ninja: () => <>
    <Ground />
    <Bud hat="ninja" eyes="squint" mouth="none" legs="wide" hands={[[-2, -34], [30, -20]]} body="#2b2b2b" />
    <Txt x={156} y={44} t="chut…" size={18} />
  </>,
  pingouin: () => <>
    <path d="M18 129 H182" stroke="#9fd3f0" strokeWidth={3} />
    <Bud x={80} legs="walk" eyes="stoned" mouth="smile" hands={[[-28, -8], [28, -8]]} />
    <g transform="translate(150 128)" {...st}>
      <ellipse cx={0} cy={-22} rx={14} ry={22} fill={INK} /><ellipse cx={0} cy={-18} rx={9} ry={16} fill="#fff" />
      <circle cx={-4} cy={-34} r={2} fill="#fff" /><circle cx={4} cy={-34} r={2} fill="#fff" /><path d="M-3 -29 l3 4 3 -4Z" fill={GOLD} />
    </g>
  </>,
  fringale: () => <>
    <Ground />
    <Bud eyes="wide" mouth="open" hands={[[18, -34], [30, -28]]} fat={1.1}>
      <path d="M14 -40 a14 9 0 0 1 28 0Z" fill="#c98a3f" {...thin} /><rect x={14} y={-40} width={28} height={4} fill={G} /><path d="M14 -36 h28 a14 6 0 0 1 -28 0" fill="#c98a3f" {...thin} />
    </Bud>
    <circle cx={150} cy={110} r={2} fill="#c98a3f" /><circle cx={160} cy={118} r={2} fill="#c98a3f" />
  </>,
  prof: () => <>
    <rect x={110} y={20} width={76} height={56} fill="#1f3b2c" {...st} />
    <text x={148} y={54} textAnchor="middle" fill="#fff" fontSize={14} fontFamily="Georgia">🌿 = mc²</text>
    <Bud x={70} hat="grad" eyes="stoned" mouth="grin" hands={[[-24, -20], [44, -60]]}><path d="M44 -60 l14 -14" stroke="#7a4b2a" strokeWidth={2.5} /></Bud>
  </>,
  bebe: () => <>
    <Ground />
    <Bud hat="bonnet" prop="pacifier" mouth="none" eyes="wide" legs="sit" y={124} hands={[[-26, -20], [30, -36]]}>
      <path d="M30 -36 l8 -12" stroke={INK} strokeWidth={2} /><circle cx={40} cy={-52} r={6} fill={PINK} {...thin} />
    </Bud>
    <Txt x={156} y={40} t="areuh" size={18} />
  </>,
  oscar: () => <>
    <Ground />
    <Bud eyes="closed" mouth="open" hands={[[-26, -20], [30, -50]]}>
      <path d="M28 -54 h4 v-14 a3 3 0 0 1 -4 0Z M26 -50 h8" fill={GOLD} {...thin} /><circle cx={30} cy={-72} r={3} fill={GOLD} {...thin} />
      <path d="M-9 -34 q-1 5 1 7 M9 -34 q1 5 -1 7" stroke="#5aa0c8" strokeWidth={2} />
    </Bud>
    <Txt x={50} y={40} t="Merci maman" size={13} />
  </>,
  vampire: () => <>
    <circle cx={160} cy={36} r={14} fill="#fff4c2" {...thin} />
    <path d="M60 70 Q50 110 40 128 H160 Q150 110 140 70Z" fill={INK} />
    <Bud eyes="stoned" mouth="fangs" prop="joint" hands={[[-34, -36], [34, -36]]} body="#9fe3c0" />
    <path d="M36 40 q6 -6 12 0 q6 -6 12 0 q-6 2 -12 6 q-6 -4 -12 -6Z" fill={INK} />
  </>,
  sansmains: () => <>
    <Ground />
    <Bud x={84} eyes="closed" mouth="o" hands={[[-10, -14], [10, -14]]} />
    <Hand x={170} y={102} rot={190} /><Joint x={122} y={100} rot={4} len={20} />
  </>,
  cowboy: () => <>
    <Ground />
    <g {...st}><path d="M160 128 V60 a8 8 0 0 1 16 0 V128" fill={G} /><path d="M160 92 h-10 v-16 a4 4 0 0 1 8 0" fill={G} /></g>
    <Bud x={86} hat="cowboy" eyes="squint" mouth="flat" prop="joint" />
  </>,
  sieste: () => <>
    <Ground y={120} />
    <Bud x={100} y={112} rot={-90} eyes="closed" mouth="o" legs="stand" />
    <Zzz x={140} y={60} />
  </>,
  nuage: () => <>
    <Ground />
    <Cloud x={100} y={62} s={3.2} />
    <Bud y={128} s={0.7} eyes="stoned" mouth="o" />
    <Txt x={98} y={66} t="PFFFOUUU" size={18} />
  </>,
  magicien: () => <>
    <Ground />
    <Bud hat="tophat" eyes="wink" mouth="grin" hands={[[-24, -20], [34, -46]]}>
      <path d="M34 -46 l16 -16" stroke={INK} strokeWidth={3} strokeLinecap="round" /><path d="M48 -60 l3 -3" stroke="#fff" strokeWidth={3} />
    </Bud>
    <Star x={156} y={40} r={6} /><Star x={170} y={60} r={4} /><Star x={146} y={64} r={3} />
    <g opacity={0.5}><Cloud x={160} y={96} s={0.8} /></g>
  </>,
  tournee: () => <>
    <Ground />
    <Bud eyes="stoned" mouth="grin" hands={[[-30, -54], [26, -20]]}>
      <ellipse cx={-30} cy={-56} rx={22} ry={4} fill="#b7b7b7" {...thin} />
      <Joint x={-46} y={-62} rot={-10} len={10} /><Joint x={-34} y={-62} rot={-10} len={10} /><Joint x={-22} y={-62} rot={-10} len={10} />
    </Bud>
    <Txt x={160} y={44} t="Pour tous !" size={15} />
  </>,
  surf: () => <>
    <path d="M10 120 Q60 60 110 100 T200 90 V140 H10Z" fill="#9fd3f0" {...thin} />
    <path d="M50 102 L150 92 L148 98 L52 108Z" fill={GOLD} {...st} />
    <Bud y={100} legs="wide" eyes="shades" mouth="grin" hands={[[-40, -40], [40, -36]]} />
  </>,
  alien: () => <>
    <Ground />
    <g {...st}><ellipse cx={150} cy={34} rx={28} ry={8} fill="#b7b7b7" /><path d="M136 30 a14 12 0 0 1 28 0" fill="#dff3ff" /></g>
    <path d="M138 42 L120 120 H180 L162 42" fill="#fff4c2" opacity={0.5} />
    <Bud x={76} hat="alien" eyes="three" mouth="smile" prop="joint" />
  </>,
  lendemain: () => <>
    <Ground />
    <Bud hat="messy" eyes="x" mouth="flat" hands={[[-16, -52], [16, -52]]} body="#7fbf95">
      <path d="M-14 -36 q4 3 8 0 M6 -36 q4 3 8 0" stroke="#6b6b6b" strokeWidth={1.2} fill="none" />
    </Bud>
    <Txt x={160} y={44} t="Aïe…" size={22} />
  </>,
  danse: () => <>
    <Ground />
    <path d="M100 0 V16" stroke={INK} /><circle cx={100} cy={26} r={10} fill="#d8d8d8" {...thin} />
    <path d="M92 22 h16 M90 28 h20 M100 16 v20" stroke={INK} strokeWidth={0.6} />
    <Bud y={128} legs="one" eyes="stoned" mouth="grin" hands={[[-30, -56], [34, -50]]} prop="joint" />
    <Note x={40} y={70} /><Note x={160} y={80} />
  </>,
};

export function SativaArt({ art, className }: { art?: string; className?: string }) {
  const scene = SCENES[art ?? ''] ?? SCENES.voeu;
  return (
    <svg viewBox="0 0 200 140" className={className} role="img" aria-hidden>
      <rect width="200" height="140" fill={PAPER} />
      {scene()}
    </svg>
  );
}

export const SATIVA_ART_IDS = Object.keys(SCENES);
