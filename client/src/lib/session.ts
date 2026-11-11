/** Session (reconnexion) + dernier profil utilisé, en localStorage. */
import type { Profile, SessionInfo } from '@shared/types';

const KEY = 'taffe:session';
const PROFILE = 'taffe:profile';
const AVATAR = 'taffe:avatar';
const AGE = 'taffe:age-ok';

const safe = <T>(fn: () => T, fallback: T): T => {
  try {
    return fn();
  } catch {
    return fallback;
  }
};

export const loadSession = (): SessionInfo | null => safe(() => JSON.parse(localStorage.getItem(KEY) ?? 'null'), null);
export const saveSession = (s: SessionInfo) => safe(() => localStorage.setItem(KEY, JSON.stringify(s)), undefined);
export const clearSession = () => safe(() => localStorage.removeItem(KEY), undefined);

export const loadProfile = (): Profile | null => safe(() => JSON.parse(localStorage.getItem(PROFILE) ?? 'null'), null);
export const saveProfile = (p: Profile) => safe(() => localStorage.setItem(PROFILE, JSON.stringify(p)), undefined);
export const loadAvatar = (): string | null => safe(() => localStorage.getItem(AVATAR), null);
export const saveAvatar = (a: string | null) =>
  safe(() => (a ? localStorage.setItem(AVATAR, a) : localStorage.removeItem(AVATAR)), undefined);

export const isAgeOk = (): boolean => safe(() => localStorage.getItem(AGE) === '1', false);
export const setAgeOk = () => safe(() => localStorage.setItem(AGE, '1'), undefined);
