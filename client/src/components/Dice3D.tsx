/**
 * Dé 3D en CSS (preserve-3d) animé avec Framer Motion.
 * Chaque nouveau `rollId` déclenche une animation qui retombe sur `value`.
 */
import { motion, useAnimationControls } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import { DICE_ANIM_MS } from '@shared/constants';
import { sfx, vibrate } from '../lib/sounds';

const PIPS: Record<number, number[]> = {
  1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8],
};
// Rotation (x, y) qui amène chaque face devant.
const FACE_ROT: Record<number, [number, number]> = {
  1: [0, 0], 6: [0, 180], 3: [0, -90], 4: [0, 90], 2: [-90, 0], 5: [90, 0],
};

function Face({ n, transform }: { n: number; transform: string }) {
  return (
    <div className="dice-face" style={{ transform }}>
      {Array.from({ length: 9 }, (_, i) => (
        <div key={i}>{PIPS[n].includes(i) && <div className="dice-pip" />}</div>
      ))}
    </div>
  );
}

interface Props {
  value: number | null;
  rollId: number | null;
  size?: number;
  sound?: boolean;
}

export function Dice3D({ value, rollId, size = 110, sound = true }: Props) {
  const controls = useAnimationControls();
  const lastRoll = useRef<number | null>(rollId);
  const turns = useRef(0);
  const h = size / 2;

  useEffect(() => {
    if (rollId === null || value === null || rollId === lastRoll.current) return;
    lastRoll.current = rollId;
    turns.current += 2;
    const [rx, ry] = FACE_ROT[Math.min(6, Math.max(1, value))];
    const spin = 360 * turns.current;
    if (sound) sfx.dice();
    vibrate([30, 40, 30]);
    void controls.start({
      rotateX: [null, spin * 0.6 + 200, spin + rx],
      rotateY: [null, spin * 0.8 + 140, spin + ry],
      y: [0, -size * 0.9, 0, -size * 0.15, 0],
      transition: { duration: DICE_ANIM_MS / 1000, ease: 'easeOut' },
    });
  }, [rollId, value, controls, size, sound]);

  // Valeur initiale sans animation
  useEffect(() => {
    if (value) {
      const [rx, ry] = FACE_ROT[value];
      controls.set({ rotateX: rx, rotateY: ry });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="dice-scene grid place-items-center" style={{ width: size * 1.6, height: size * 1.6 }}>
      <motion.div className="dice-cube" animate={controls} style={{ width: size, height: size }}>
        <Face n={1} transform={`translateZ(${h}px)`} />
        <Face n={6} transform={`rotateY(180deg) translateZ(${h}px)`} />
        <Face n={3} transform={`rotateY(90deg) translateZ(${h}px)`} />
        <Face n={4} transform={`rotateY(-90deg) translateZ(${h}px)`} />
        <Face n={2} transform={`rotateX(90deg) translateZ(${h}px)`} />
        <Face n={5} transform={`rotateX(-90deg) translateZ(${h}px)`} />
      </motion.div>
    </div>
  );
}

/**
 * Détection de secousse (accéléromètre). Sur iOS il faut demander la
 * permission suite à un tap : `request()`.
 */
export function useShake(onShake: () => void, enabled: boolean) {
  const [permission, setPermission] = useState<'unknown' | 'granted' | 'denied' | 'unsupported'>(() =>
    typeof window === 'undefined' || !('DeviceMotionEvent' in window) ? 'unsupported' : 'unknown');
  const cb = useRef(onShake);
  cb.current = onShake;

  const needsRequest = typeof (window as unknown as { DeviceMotionEvent?: { requestPermission?: unknown } }).DeviceMotionEvent?.requestPermission === 'function';

  const request = useCallback(async () => {
    try {
      const DME = (window as unknown as { DeviceMotionEvent: { requestPermission?: () => Promise<string> } }).DeviceMotionEvent;
      if (DME.requestPermission) setPermission((await DME.requestPermission()) === 'granted' ? 'granted' : 'denied');
      else setPermission('granted');
    } catch {
      setPermission('denied');
    }
  }, []);

  useEffect(() => {
    if (!needsRequest && permission === 'unknown') setPermission('granted');
  }, [needsRequest, permission]);

  useEffect(() => {
    if (!enabled || permission !== 'granted') return;
    let last = 0;
    const onMotion = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity ?? e.acceleration;
      if (!a) return;
      const force = Math.abs(a.x ?? 0) + Math.abs(a.y ?? 0) + Math.abs(a.z ?? 0);
      if (force > 38 && Date.now() - last > 1500) {
        last = Date.now();
        cb.current();
      }
    };
    window.addEventListener('devicemotion', onMotion);
    return () => window.removeEventListener('devicemotion', onMotion);
  }, [enabled, permission]);

  return { permission, needsRequest: needsRequest && permission === 'unknown', request };
}
