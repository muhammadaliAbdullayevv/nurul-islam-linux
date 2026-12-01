import { Capacitor } from '@capacitor/core';

/**
 * Centralized dynamic chunk loaders for secondary lazy tabs & modals.
 * Core daily tabs (Home, Quran, Prayer, Qibla, Tasbih, Azkar, Names, Profile)
 * are statically bundled in App.tsx so they open in 0ms with zero spinner.
 * Secondary local tabs are eagerly preloaded right after first paint on native
 * Android APK & Linux Desktop (local disk, 0 network cost), and gently warmed
 * during idle time on public Web.
 */

export const tabLoaders = {
  quran: () => import('../components/tabs/QuranTab').then((m) => ({ default: m.QuranTab })),
  prayer: () => import('../components/tabs/PrayerTab').then((m) => ({ default: m.PrayerTab })),
  qibla: () => import('../components/tabs/QiblaTab').then((m) => ({ default: m.QiblaTab })),
  tasbih: () => import('../components/tabs/TasbihTab').then((m) => ({ default: m.TasbihTab })),
  azkar: () => import('../components/tabs/AzkarTab').then((m) => ({ default: m.AzkarTab })),
  names: () => import('../components/tabs/NamesTab').then((m) => ({ default: m.NamesTab })),
  profile: () => import('../components/tabs/ProfileTab').then((m) => ({ default: m.ProfileTab })),
  zakat: () => import('../components/tabs/ZakatTab').then((m) => ({ default: m.ZakatTab })),
  qazo: () => import('../components/tabs/QazoTab').then((m) => ({ default: m.QazoTab })),
  ramadan: () => import('../components/tabs/RamadanTab').then((m) => ({ default: m.RamadanTab })),
  guide: () => import('../components/tabs/PrayerGuideTab').then((m) => ({ default: m.PrayerGuideTab })),
  masjids: () => import('../components/tabs/MasjidsTab').then((m) => ({ default: m.MasjidsTab })),
  ehson: () => import('../components/tabs/MasjidEhsonTab').then((m) => ({ default: m.MasjidEhsonTab })),
  juma: () => import('../components/tabs/JumaTab').then((m) => ({ default: m.JumaTab })),
  quiz: () => import('../components/tabs/QuizTab').then((m) => ({ default: m.QuizTab })),
  hifz: () => import('../components/tabs/HifzTab').then((m) => ({ default: m.HifzTab })),
  life: () => import('../components/tabs/LifeGuideTab').then((m) => ({ default: m.LifeGuideTab })),
  fiqh: () => import('../components/tabs/FiqhTab').then((m) => ({ default: m.FiqhTab })),
  tajweed: () => import('../components/tabs/TajweedTab').then((m) => ({ default: m.TajweedTab })),
  seerah: () => import('../components/tabs/SeerahTab').then((m) => ({ default: m.SeerahTab })),
  wisdom: () => import('../components/tabs/WisdomTab').then((m) => ({ default: m.WisdomTab })),
  library: () => import('../components/tabs/LibraryTab').then((m) => ({ default: m.LibraryTab })),
  radio: () => import('../components/tabs/RadioTab').then((m) => ({ default: m.RadioTab })),
  haramain: () => import('../components/tabs/HaramainLiveTab').then((m) => ({ default: m.HaramainLiveTab })),
} as const;

export const modalLoaders = {
  onboarding: () => import('../components/OnboardingModal').then((m) => ({ default: m.OnboardingModal })),
  city: () => import('../components/CitySelectorModal').then((m) => ({ default: m.CitySelectorModal })),
} as const;

export type LazyTabKey = keyof typeof tabLoaders;

const ALL_LAZY_TAB_KEYS: LazyTabKey[] = [
  'quran',
  'prayer',
  'azkar',
  'tasbih',
  'qibla',
  'names',
  'profile',
  'haramain',
  'library',
  'radio',
  'ramadan',
  'wisdom',
  'guide',
  'masjids',
  'juma',
  'zakat',
  'qazo',
  'ehson',
  'quiz',
  'hifz',
  'life',
  'fiqh',
  'tajweed',
  'seerah',
];

const prefetchedKeys = new Set<string>();

interface NetworkInformationLike {
  saveData?: boolean;
  effectiveType?: string;
}

export function isConstrainedNetwork(): boolean {
  if (typeof navigator === 'undefined') return false;
  const conn = (navigator as Navigator & { connection?: NetworkInformationLike }).connection;
  if (!conn) return false;
  if (conn.saveData) return true;
  if (conn.effectiveType === '2g' || conn.effectiveType === 'slow-2g') return true;
  return false;
}

function isLocalNativeApp(): boolean {
  if (typeof window === 'undefined') return false;
  if (Capacitor.isNativePlatform()) return true;
  const isDesktop =
    new URLSearchParams(window.location.search).get('desktop') === '1' ||
    Boolean((window as Window & { __NQ_LINUX_DESKTOP__?: boolean }).__NQ_LINUX_DESKTOP__);
  return isDesktop;
}

function normalizeTabKey(rawTabId: string): LazyTabKey | null {
  const base = rawTabId.includes(':') ? rawTabId.split(':')[0] : rawTabId;
  if (base in tabLoaders) {
    return base as LazyTabKey;
  }
  return null;
}

/**
 * Prefetch a single secondary tab chunk silently (idempotent).
 * Safe to invoke on pointer/touch/hover before click completes.
 */
export function prefetchTab(rawTabId: string): void {
  const key = normalizeTabKey(rawTabId);
  if (!key || prefetchedKeys.has(key)) return;
  prefetchedKeys.add(key);
  tabLoaders[key]().catch(() => {
    prefetchedKeys.delete(key);
  });
}

/** Prefetch CitySelectorModal chunk silently on idle or before opening. */
export function prefetchCityModal(): void {
  if (prefetchedKeys.has('__city_modal__')) return;
  prefetchedKeys.add('__city_modal__');
  modalLoaders.city().catch(() => {
    prefetchedKeys.delete('__city_modal__');
  });
}

/**
 * Warms secondary & navigation tab chunks in small non-blocking waves right after first paint.
 * On native Android & Linux Desktop (all assets are local on disk), chunks are warmed
 * right after paint so switching anywhere in the app stays instant.
 */
export function scheduleIdleTabPrefetch(): () => void {
  if (typeof window === 'undefined') return () => {};
  const localApp = isLocalNativeApp();
  if (!localApp && isConstrainedNetwork()) {
    return () => {};
  }

  let cancelled = false;
  const timers: number[] = [];

  const batchSize = localApp ? 4 : 3;
  const baseDelayMs = localApp ? 80 : 450;
  const stepDelayMs = localApp ? 110 : 450;

  const scheduleWarmCity = window.setTimeout(() => {
    if (!cancelled) prefetchCityModal();
  }, baseDelayMs);
  timers.push(scheduleWarmCity);

  for (let i = 0; i < ALL_LAZY_TAB_KEYS.length; i += batchSize) {
    const batch = ALL_LAZY_TAB_KEYS.slice(i, i + batchSize);
    const waveIdx = Math.floor(i / batchSize);
    const id = window.setTimeout(() => {
      if (cancelled) return;
      for (const key of batch) {
        prefetchTab(key);
      }
    }, baseDelayMs + waveIdx * stepDelayMs);
    timers.push(id);
  }

  return () => {
    cancelled = true;
    for (const id of timers) {
      window.clearTimeout(id);
    }
  };
}
