/** Les deux tas de cartes (Sativa / Indica) posés à côté du plateau. */
import type { RoomView } from '@shared/types';
import { CardBack } from './PlayingCard';

function Pile({ deck, left, total, width }: { deck: 'sativa' | 'indica'; left: number; total: number; width: number }) {
  const layers = Math.max(1, Math.min(9, Math.ceil((left / total) * 9)));
  const h = width * 1.4;
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="relative" style={{ width: width + layers * 1.5, height: h + layers * 1.5 }}>
        <div className="absolute rounded-xl bg-black/60 blur-md" style={{ left: 4, top: 8, width, height: h }} />
        {Array.from({ length: layers }, (_, i) => (
          <div key={i} className="absolute"
            style={{ left: i * 1.5, top: (layers - 1 - i) * 1.5, width, height: h, transform: `rotate(${((i * 37) % 7) - 3}deg)` }}>
            <CardBack deck={deck} className="h-full w-full" style={{ fontSize: width * 0.32 }} />
          </div>
        ))}
      </div>
      <div className="text-center leading-tight">
        <div className="font-serif text-sm text-white/80">{deck === 'sativa' ? 'Sativa' : 'Indica'}</div>
        <div className="text-[10px] text-white/40">{left} cartes</div>
      </div>
    </div>
  );
}

export function CardDecks({ view, width = 52, direction = 'col' }: { view: RoomView; width?: number; direction?: 'col' | 'row' }) {
  const drawing = view.pending?.kind === 'draw' && view.pending.resolve.type === 'draw' ? view.pending.resolve.deck : null;
  return (
    <div className={`flex ${direction === 'col' ? 'flex-col' : 'flex-row'} items-center justify-center gap-4`}>
      {(['sativa', 'indica'] as const).map((d) => (
        <div key={d} className={drawing && drawing !== d ? 'opacity-40' : ''}>
          <Pile deck={d} left={view.decks[d].left} total={view.decks[d].total} width={width} />
        </div>
      ))}
    </div>
  );
}
