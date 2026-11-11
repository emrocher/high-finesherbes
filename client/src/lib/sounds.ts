/**
 * Sons 100 % synthétisés (WebAudio) : pas de fichiers à héberger.
 * Les navigateurs mobiles exigent un geste utilisateur avant de jouer du son :
 * `unlockAudio()` est appelé au premier tap.
 */
import { useEffect as useEffectAlarm } from 'react';
import type { SignatureSound } from '@shared/constants';
import { serverNow } from './store';

let ctx: AudioContext | null = null;
let muted = false;

export const setMuted = (m: boolean) => (muted = m);
export const isMuted = () => muted;

function ac(): AudioContext | null {
  if (muted) return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export function unlockAudio() {
  ac();
}

interface ToneOpts {
  freq: number;
  to?: number; // glissando vers cette fréquence
  dur: number;
  type?: OscillatorType;
  vol?: number;
  delay?: number;
  attack?: number;
}

function tone({ freq, to, dur, type = 'sine', vol = 0.18, delay = 0, attack = 0.01 }: ToneOpts) {
  const a = ac();
  if (!a) return;
  const t0 = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

function noise(dur: number, vol = 0.12, delay = 0, filterFreq = 1200) {
  const a = ac();
  if (!a) return;
  const t0 = a.currentTime + delay;
  const buf = a.createBuffer(1, a.sampleRate * dur, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = filterFreq;
  const g = a.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(a.destination);
  src.start(t0);
}

/** Sons "signature" joués quand un joueur avance. */
export function playSignature(id: SignatureSound) {
  switch (id) {
    case 'bulles':
      for (let i = 0; i < 6; i++) tone({ freq: 300 + Math.random() * 500, to: 900 + Math.random() * 600, dur: 0.08, delay: i * 0.07, vol: 0.12 });
      break;
    case 'laser':
      tone({ freq: 1800, to: 120, dur: 0.45, type: 'sawtooth', vol: 0.08 });
      tone({ freq: 1200, to: 80, dur: 0.45, type: 'square', vol: 0.04, delay: 0.05 });
      break;
    case 'gong':
      [110, 220.5, 331, 443].forEach((f, i) => tone({ freq: f, dur: 2.2 - i * 0.3, vol: 0.12 / (i + 1), attack: 0.005 }));
      break;
    case 'boing':
      tone({ freq: 140, to: 600, dur: 0.25, type: 'triangle', vol: 0.2 });
      tone({ freq: 600, to: 200, dur: 0.3, type: 'triangle', vol: 0.15, delay: 0.22 });
      break;
    case 'piece':
      tone({ freq: 988, dur: 0.08, type: 'square', vol: 0.08 });
      tone({ freq: 1319, dur: 0.35, type: 'square', vol: 0.08, delay: 0.08 });
      break;
    case 'carillon':
      [1046, 1318, 1568, 2093].forEach((f, i) => tone({ freq: f, dur: 0.9, vol: 0.08, delay: i * 0.09 }));
      break;
    case 'reggae':
      [0, 0.3].forEach((d) => {
        [196, 247, 294].forEach((f) => tone({ freq: f, dur: 0.12, type: 'square', vol: 0.05, delay: d + 0.15 }));
      });
      tone({ freq: 98, dur: 0.5, type: 'sine', vol: 0.25 });
      break;
    case 'cosmique':
      tone({ freq: 220, to: 880, dur: 1.2, type: 'sine', vol: 0.1, attack: 0.4 });
      tone({ freq: 330, to: 1320, dur: 1.2, type: 'triangle', vol: 0.05, attack: 0.4 });
      noise(1.2, 0.04, 0, 3000);
      break;
  }
}

export const sfx = {
  dice() {
    for (let i = 0; i < 8; i++) noise(0.04, 0.15, i * 0.11 * (1 + i * 0.12), 2500);
  },
  step() {
    tone({ freq: 520 + Math.random() * 60, dur: 0.06, type: 'triangle', vol: 0.08 });
  },
  card() {
    noise(0.15, 0.08, 0, 4000);
    tone({ freq: 660, to: 990, dur: 0.15, vol: 0.08 });
  },
  success() {
    [523, 659, 784, 1046].forEach((f, i) => tone({ freq: f, dur: 0.25, type: 'triangle', vol: 0.12, delay: i * 0.08 }));
  },
  fail() {
    tone({ freq: 330, to: 110, dur: 0.6, type: 'sawtooth', vol: 0.08 });
  },
  tick() {
    tone({ freq: 1200, dur: 0.03, type: 'square', vol: 0.04 });
  },
  go() {
    tone({ freq: 880, dur: 0.15, type: 'square', vol: 0.12 });
  },
  turn() {
    tone({ freq: 440, dur: 0.12, vol: 0.12 });
    tone({ freq: 660, dur: 0.2, vol: 0.12, delay: 0.12 });
  },
  /** Fin de chrono : sonnerie type minuteur de cuisine. */
  alarm() {
    for (let r = 0; r < 4; r++) {
      [0, 0.12, 0.24].forEach((d) => tone({ freq: 1320, dur: 0.09, type: 'square', vol: 0.13, delay: r * 0.55 + d }));
    }
  },
  shutter() {
    noise(0.05, 0.25, 0, 6000);
    noise(0.07, 0.18, 0.09, 3500);
  },
  lift() {
    noise(0.12, 0.1, 0, 3000);
    tone({ freq: 300, to: 620, dur: 0.18, type: 'triangle', vol: 0.07 });
  },
  victory() {
    [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone({ freq: f, dur: 0.3, type: 'triangle', vol: 0.14, delay: i * 0.13 }));
  },
};

export function vibrate(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* pas supporté */
  }
}

/** Fait sonner l'alarme quand le chrono `endsAt` (heure serveur) arrive à zéro. */
export function useAlarm(endsAt: number | null | undefined, enabled = true) {
  useEffectAlarm(() => {
    if (!endsAt || !enabled) return;
    const ms = endsAt - serverNow();
    if (ms < -500) return;
    const t = window.setTimeout(() => {
      sfx.alarm();
      vibrate([300, 120, 300, 120, 300]);
    }, Math.max(0, ms));
    return () => clearTimeout(t);
  }, [endsAt, enabled]);
}
