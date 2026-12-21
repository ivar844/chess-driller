import { DEFAULT_KIDS_PROFILE_ID, deleteKidsProgress } from './kidsStorage';

export interface KidsProfile {
  id: string;
  name: string;
  emoji: string;
}

export interface KidsProfileState {
  profiles: KidsProfile[];
  activeId: string | null;
}

export const PROFILE_EMOJIS = ['🐶', '🦊', '🦁', '🐼', '🐸', '🦉', '🦖', '🦄', '🐙', '🐉', '🚀', '🐱'];

const PROFILES_KEY = 'skak-aevintyri:profiles:v1';
const LEGACY_PROGRESS_KEY = 'skak-aevintyri:v1';

export function loadKidsProfiles(): KidsProfileState {
  try {
    const raw = window.localStorage.getItem(PROFILES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<KidsProfileState>;
      const profiles = Array.isArray(parsed.profiles) ? parsed.profiles : [];
      const activeId = profiles.some((p) => p.id === parsed.activeId) ? (parsed.activeId ?? null) : null;
      return { profiles, activeId };
    }
    // Progress saved before profiles existed becomes the first profile.
    if (window.localStorage.getItem(LEGACY_PROGRESS_KEY)) {
      const state: KidsProfileState = {
        profiles: [{ id: DEFAULT_KIDS_PROFILE_ID, name: 'Krakki', emoji: '🐶' }],
        activeId: DEFAULT_KIDS_PROFILE_ID,
      };
      saveKidsProfiles(state);
      return state;
    }
  } catch {
    // ignore storage errors
  }
  return { profiles: [], activeId: null };
}

export function saveKidsProfiles(state: KidsProfileState): void {
  try {
    window.localStorage.setItem(PROFILES_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function createKidsProfile(state: KidsProfileState, name: string, emoji: string): KidsProfileState {
  const profile: KidsProfile = {
    id: `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim().slice(0, 20) || 'Krakki',
    emoji,
  };
  return { profiles: [...state.profiles, profile], activeId: profile.id };
}

export function removeKidsProfile(state: KidsProfileState, id: string): KidsProfileState {
  deleteKidsProgress(id);
  const profiles = state.profiles.filter((p) => p.id !== id);
  return { profiles, activeId: state.activeId === id ? null : state.activeId };
}
