import React, { useState, useEffect, useRef, useCallback, useMemo, Suspense, lazy } from 'react';
import { Capacitor } from '@capacitor/core';
import { ArrowDownCircle, CloudDownload, ShieldAlert, Star, X } from 'lucide-react';
import { AndroidShell } from './components/AndroidShell';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { ThemeProvider, useTheme } from './contexts/ThemeContext';
import { LanguageProvider, LANGUAGE_OPTIONS, useLanguage } from './contexts/LanguageContext';
import { HomeTab } from './components/tabs/HomeTab';
import type { HubSection } from './components/tabs/AzkarTab';
import { QuranMiniPlayer } from './components/QuranMiniPlayer';
import { RadioMiniPlayer } from './components/RadioMiniPlayer';
import { QuranRadioState, quranRadioPlayer } from './utils/quranRadioPlayer';
import { useDayKey } from './components/LivePrayerClock';
import {
  hasNativeQuranAudioBridge,
  getNativeAudioState,
  subscribeNativeAudioState,
  consumeNativePendingOpen,
  getAllDownloadProgress,
  subscribeAllAudioDownloads,
  AudioDownloadProgress,
  NativeQuranAudioState,
} from './utils/nativeQuranAudio';
import { webQuranPlayer } from './utils/webQuranPlayer';
import {
  getWebAudioDownloadSnapshot,
  subscribeWebAudioDownloads,
} from './utils/webOfflineAudio';
import { AppLanguage, AsrMethod, Bookmark, CalcMethod, Coordinates, TranslationId } from './types';
import {
  DEFAULT_CITY,
  calculatePrayerTimes,
  cleanModernUzPlaceName,
  findNearestCity,
  getLocalizedCityLabel,
  isLocationKnownInCatalog,
  loadFullLocationCatalog,
  resolveRegionFromCoords,
} from './utils/prayerTimes';
import {
  DEFAULT_ALERT_PREFS,
  PrayerAlertPrefs,
  checkNativeLocationPermission,
  checkNativeNotificationPermission,
  getNativeFastLocation,
  isNativeAndroidBridgeAvailable,
  launchNativeInAppReview,
  loadAlertPrefs,
  playPrayerChimePreview,
  openExternalUrl,
  openPlayStoreRatingPage,
  requestNativeLocationPermission,
  requestNativeNotificationPermission,
  saveAlertPrefs,
  syncNativeAlertsAndWidget
} from './utils/nativePrayerBridge';
import {
  RemoteAppRelease,
  UpdateDownloadStatus,
  canRequestNativeInstallPermission,
  checkForAppUpdate,
  isDesktopRpmUpdaterSupported,
  isNativeUpdaterSupported,
  startInAppUpdate,
  getReleaseNoteText
} from './utils/appUpdater';
import { HOME_PAGE2_LEARNED_EVENT, sendAnonymousHeartbeat } from './utils/telemetry';
import {
  DeviceDirective,
  REMOTE_FORCE_UPDATE_EVENT,
  RemoteAppConfig,
  getCachedDeviceDirective,
  getCachedRemoteAppConfig,
  markReviewPromptAction,
  recordAppOpenAndShouldPromptReview,
  submitUserFeedback,
  subscribeDeviceDirective,
  subscribeRemoteAppConfig,
  syncAppLive,
} from './utils/remoteAppConfig';
import { addQuranListenSeconds, ACTIVITY_UPDATED_EVENT, resetUserActivity } from './utils/userActivity';
import {
  PROGRESS_RESTORED_EVENT,
  PendingRestoreCandidate,
  acceptPendingRestoreCandidate,
  dismissPendingRestoreCandidate,
  getPendingRestoreCandidate,
  installAutoProgressInterceptor,
  subscribeRestorePrompt,
  syncOrAutoRestoreProgress,
} from './utils/progressSync';
import { modalLoaders, scheduleIdleTabPrefetch, tabLoaders } from './utils/tabLoaders';

const QuranTab = lazy(tabLoaders.quran);
const PrayerTab = lazy(tabLoaders.prayer);
const QiblaTab = lazy(tabLoaders.qibla);
const TasbihTab = lazy(tabLoaders.tasbih);
const AzkarTab = lazy(tabLoaders.azkar);
const NamesTab = lazy(tabLoaders.names);
const ProfileTab = lazy(tabLoaders.profile);
const ZakatTab = lazy(tabLoaders.zakat);
const QazoTab = lazy(tabLoaders.qazo);
const RamadanTab = lazy(tabLoaders.ramadan);
const PrayerGuideTab = lazy(tabLoaders.guide);
const MasjidsTab = lazy(tabLoaders.masjids);
const MasjidEhsonTab = lazy(tabLoaders.ehson);
const JumaTab = lazy(tabLoaders.juma);
const QuizTab = lazy(tabLoaders.quiz);
const HifzTab = lazy(tabLoaders.hifz);
const LifeGuideTab = lazy(tabLoaders.life);
const FiqhTab = lazy(tabLoaders.fiqh);
const TajweedTab = lazy(tabLoaders.tajweed);
const SeerahTab = lazy(tabLoaders.seerah);
const WisdomTab = lazy(tabLoaders.wisdom);
const LibraryTab = lazy(tabLoaders.library);
const RadioTab = lazy(tabLoaders.radio);
const HaramainLiveTab = lazy(tabLoaders.haramain);
const OnboardingModal = lazy(modalLoaders.onboarding);
const CitySelectorModal = lazy(modalLoaders.city);

/**
 * Only reveals a subtle spinner if a secondary remote Web chunk takes >240ms.
 * Prevents distracting spinner flashes on local APK / Desktop / cached chunks.
 */
function DelayedTabFallback() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setVisible(true), 240);
    return () => window.clearTimeout(id);
  }, []);
  if (!visible) return null;
  return (
    <div className="flex items-center justify-center py-16">
      <div className="w-6 h-6 rounded-full border-2 border-[#158509]/30 border-t-[#158509] animate-spin" />
    </div>
  );
}

const VALID_WEB_TABS = new Set([
  'home',
  'quran',
  'prayer',
  'qibla',
  'tasbih',
  'azkar',
  'names',
  'zakat',
  'qazo',
  'ramadan',
  'guide',
  'masjids',
  'ehson',
  'juma',
  'quiz',
  'hifz',
  'life',
  'fiqh',
  'tajweed',
  'seerah',
  'wisdom',
  'library',
  'radio',
  'haramain',
  'profile',
]);

const VALID_AZKAR_SECTIONS = new Set<HubSection>([
  'hub',
  'duas',
  'zikr',
  'hadith',
  'ayats',
  'farz',
  'niyat',
  'saved',
]);

interface ParsedWebRoute {
  tab: string;
  azkarSection: HubSection;
  namesMode: 'list' | 'quiz';
  surahNumber: number | null;
  ayahNumber: number | null;
}

function parseHashRoute(hashStr: string): ParsedWebRoute {
  const fallback: ParsedWebRoute = {
    tab: 'home',
    azkarSection: 'hub',
    namesMode: 'list',
    surahNumber: null,
    ayahNumber: null,
  };
  const clean = hashStr.replace(/^#\/?/, '').trim();
  if (!clean) return fallback;
  const parts = clean.split('/').filter(Boolean);
  const first = (parts[0] || '').toLowerCase();
  if (!VALID_WEB_TABS.has(first)) return fallback;

  if (first === 'quran') {
    const sNum = parts[1] ? Number(parts[1]) : NaN;
    const aNum = parts[2] ? Number(parts[2]) : NaN;
    return {
      ...fallback,
      tab: 'quran',
      surahNumber: Number.isInteger(sNum) && sNum >= 1 && sNum <= 114 ? sNum : null,
      ayahNumber: Number.isInteger(aNum) && aNum >= 1 ? aNum : null,
    };
  }
  if (first === 'azkar') {
    const sub = (parts[1] || 'hub').toLowerCase() as HubSection;
    return {
      ...fallback,
      tab: 'azkar',
      azkarSection: VALID_AZKAR_SECTIONS.has(sub) ? sub : 'hub',
    };
  }
  if (first === 'names') {
    return {
      ...fallback,
      tab: 'names',
      namesMode: parts[1] === 'quiz' ? 'quiz' : 'list',
    };
  }
  return { ...fallback, tab: first };
}

function buildHashRoute(route: ParsedWebRoute): string {
  if (route.tab === 'home') return '#home';
  if (route.tab === 'quran') {
    if (route.surahNumber) {
      return route.ayahNumber && route.ayahNumber > 1
        ? `#quran/${route.surahNumber}/${route.ayahNumber}`
        : `#quran/${route.surahNumber}`;
    }
    return '#quran';
  }
  if (route.tab === 'azkar' && route.azkarSection !== 'hub') {
    return `#azkar/${route.azkarSection}`;
  }
  if (route.tab === 'names' && route.namesMode === 'quiz') {
    return '#names/quiz';
  }
  return `#${route.tab}`;
}

export default function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AppContent />
      </LanguageProvider>
    </ThemeProvider>
  );
}

function AppContent() {
  const { isDay, setTheme } = useTheme();
  const { language, setLanguage, t } = useLanguage();
  const initialRoute = useMemo(
    () => (typeof window !== 'undefined' ? parseHashRoute(window.location.hash) : parseHashRoute('')),
    []
  );
  const [activeTab, setActiveTab] = useState<string>(initialRoute.tab);
  const [azkarInitialSection, setAzkarInitialSection] = useState<HubSection>(initialRoute.azkarSection);
  const [namesInitialMode, setNamesInitialMode] = useState<'list' | 'quiz'>(initialRoute.namesMode);
  const [selectedSurahNumber, setSelectedSurahNumber] = useState<number | null>(initialRoute.surahNumber);
  const [selectedAyahNumber, setSelectedAyahNumber] = useState<number | null>(initialRoute.ayahNumber);
  const [surahReturnTab, setSurahReturnTab] = useState<string | null>(null);
  const [isReadingSurah, setIsReadingSurah] = useState(Boolean(initialRoute.surahNumber));
  const [isReadingBook, setIsReadingBook] = useState(false);
  const [isCityModalOpen, setIsCityModalOpen] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => {
    try {
      // On public web browsers, let visitors jump straight into the live website immediately (zero friction!)
      // Keep the guided 3-step setup modal for native Android APK & Linux Desktop installations.
      const isDesktopApp =
        typeof window !== 'undefined' &&
        (new URLSearchParams(window.location.search).get('desktop') === '1' ||
          Boolean((window as Window & { __NQ_LINUX_DESKTOP__?: boolean }).__NQ_LINUX_DESKTOP__));
      if (!Capacitor.isNativePlatform() && !isDesktopApp) {
        return false;
      }
      if (localStorage.getItem('nq_onboarding_done') === '1') return false;
      if (localStorage.getItem('nq_onboarding_in_progress') === '1') return true;
      if (localStorage.getItem('nq_city') && localStorage.getItem('nq_language')) {
        localStorage.setItem('nq_onboarding_done', '1');
        return false;
      }
      localStorage.setItem('nq_onboarding_in_progress', '1');
      return true;
    } catch {
      return false;
    }
  });
  const [alertPrefs, setAlertPrefs] = useState<PrayerAlertPrefs>(loadAlertPrefs);
  const [updateRelease, setUpdateRelease] = useState<RemoteAppRelease | null>(null);
  const [updateStatus, setUpdateStatus] = useState<UpdateDownloadStatus>('idle');
  const [updateProgress, setUpdateProgress] = useState<number>(0);
  const [isUpdateModalOpen, setIsUpdateModalOpen] = useState(false);
  const [remoteConfig, setRemoteConfig] = useState<RemoteAppConfig>(() => getCachedRemoteAppConfig());
  const [deviceDirective, setDeviceDirective] = useState<DeviceDirective>(() => getCachedDeviceDirective());
  const [showReviewPrompt, setShowReviewPrompt] = useState(false);
  const [ratingStars, setRatingStars] = useState<number>(5);
  const [ratingComment, setRatingComment] = useState<string>('');
  const [ratingSending, setRatingSending] = useState<boolean>(false);
  const [ratingSubmitted, setRatingSubmitted] = useState<boolean>(false);
  const [restoreCandidate, setRestoreCandidate] = useState<PendingRestoreCandidate | null>(() =>
    getPendingRestoreCandidate()
  );
  const [nativeAudioState, setNativeAudioState] = useState<NativeQuranAudioState>(() =>
    hasNativeQuranAudioBridge() ? getNativeAudioState() : webQuranPlayer.getState()
  );
  const [radioState, setRadioState] = useState<QuranRadioState>(() => quranRadioPlayer.getState());
  const [downloadMap, setDownloadMap] = useState<Record<number, AudioDownloadProgress>>(() =>
    hasNativeQuranAudioBridge() ? getAllDownloadProgress() : getWebAudioDownloadSnapshot()
  );
  const hadSavedCityOnBootRef = useRef<boolean>(
    (() => {
      try {
        return Boolean(localStorage.getItem('nq_city'));
      } catch {
        return true;
      }
    })()
  );
  const userSelectedCityRef = useRef<boolean>(false);
  const tabHistoryRef = useRef<string[]>([]);
  const surahReturnTabRef = useRef<string | null>(null);
  const updateStatusRef = useRef<UpdateDownloadStatus>('idle');
  const updateReleaseRef = useRef<RemoteAppRelease | null>(null);
  const showOnboardingRef = useRef<boolean>(showOnboarding);
  const dismissedUpdateCodeRef = useRef<number | null>(null);
  const lastUpdateCheckAtRef = useRef<number>(0);
  const isCheckingUpdateRef = useRef<boolean>(false);
  const hiddenAtRef = useRef<number | null>(null);

  useEffect(() => {
    updateStatusRef.current = updateStatus;
  }, [updateStatus]);

  useEffect(() => {
    updateReleaseRef.current = updateRelease;
  }, [updateRelease]);

  useEffect(() => {
    showOnboardingRef.current = showOnboarding;
    // If an update was found while first-run onboarding was open, show it right after onboarding finishes
    if (!showOnboarding && updateReleaseRef.current && dismissedUpdateCodeRef.current !== updateReleaseRef.current.versionCode) {
      setIsUpdateModalOpen(true);
    }
  }, [showOnboarding]);

  const handleDismissUpdateModal = useCallback(() => {
    if (updateReleaseRef.current && !updateReleaseRef.current.forceUpdate) {
      dismissedUpdateCodeRef.current = updateReleaseRef.current.versionCode;
    }
    setIsUpdateModalOpen(false);
  }, []);

  const handleCheckUpdate = useCallback(async (silent = false, forceCheck = false) => {
    // Public web browsers auto-update via Service Worker; never block website users with APK/RPM OTA modals
    if (silent && !isNativeUpdaterSupported()) return;
    if (isCheckingUpdateRef.current) return;
    if (
      silent &&
      (updateStatusRef.current === 'downloading' ||
        updateStatusRef.current === 'installing' ||
        updateStatusRef.current === 'needs_permission')
    ) {
      return;
    }
    const now = Date.now();
    if (silent && !forceCheck && now - lastUpdateCheckAtRef.current < 10_000) {
      return;
    }

    isCheckingUpdateRef.current = true;
    lastUpdateCheckAtRef.current = now;
    if (!silent) {
      dismissedUpdateCodeRef.current = null;
      setUpdateStatus('checking');
    }
    try {
      const { hasUpdate, remote } = await checkForAppUpdate();
      if (hasUpdate && remote) {
        setUpdateRelease(remote);
        setUpdateStatus('available');
        const wasDismissed =
          silent &&
          !remote.forceUpdate &&
          dismissedUpdateCodeRef.current === remote.versionCode;
        if (remote.forceUpdate || (!wasDismissed && !showOnboardingRef.current)) {
          setIsUpdateModalOpen(true);
        }
      } else {
        setUpdateRelease(null);
        setIsUpdateModalOpen(false);
        if (!silent) {
          setUpdateStatus('up_to_date');
        }
      }
    } catch {
      if (!silent) {
        setUpdateStatus('error');
      }
    } finally {
      isCheckingUpdateRef.current = false;
    }
  }, []);

  const handleStartUpdate = useCallback(() => {
    const rel = updateReleaseRef.current || updateRelease;
    if (!rel) return;
    setUpdateProgress(0);
    setUpdateStatus('downloading');
    startInAppUpdate(
      rel.apkUrl,
      (pct, status) => {
        setUpdateProgress(pct);
        setUpdateStatus(status);
      },
      rel.rpmUrl
    );
  }, [updateRelease]);

  // Check for updates immediately on app launch, on resume from background, on reconnect, and every 60s while open
  useEffect(() => {
    const initialTimer = window.setTimeout(() => {
      void handleCheckUpdate(true, true);
    }, 500);

    const handleResumeCheck = () => {
      if (
        !isDesktopRpmUpdaterSupported() &&
        updateStatusRef.current === 'needs_permission' &&
        updateReleaseRef.current &&
        canRequestNativeInstallPermission()
      ) {
        handleStartUpdate();
        return;
      }
      // Whenever the user closes/minimizes the app and reopens it, reset "Later" dismissal so the update popup shows again
      if (hiddenAtRef.current !== null) {
        dismissedUpdateCodeRef.current = null;
      }
      hiddenAtRef.current = null;
      void handleCheckUpdate(true, true);
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAtRef.current = Date.now();
      } else if (document.visibilityState === 'visible') {
        handleResumeCheck();
      }
    };

    const onWindowFocus = () => {
      if (document.visibilityState === 'visible') {
        handleResumeCheck();
      }
    };

    const onOnline = () => {
      void handleCheckUpdate(true, true);
    };

    const win = window as Window & { __nqOnAppResume?: () => void };
    win.__nqOnAppResume = () => {
      dismissedUpdateCodeRef.current = null;
      handleResumeCheck();
    };

    const livePollId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void handleCheckUpdate(true, true);
      }
    }, 60_000);

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', onWindowFocus);
    window.addEventListener('online', onOnline);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(livePollId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', onWindowFocus);
      window.removeEventListener('online', onOnline);
      if (win.__nqOnAppResume === handleResumeCheck) {
        delete win.__nqOnAppResume;
      }
    };
  }, [handleCheckUpdate, handleStartUpdate]);

  const pushWebHash = useCallback((route: ParsedWebRoute) => {
    if (typeof window === 'undefined' || Capacitor.isNativePlatform()) return;
    const nextHash = buildHashRoute(route);
    if (window.location.hash !== nextHash) {
      try {
        window.history.pushState(null, '', `${window.location.pathname}${window.location.search}${nextHash}`);
      } catch {
        // Ignore history restrictions in sandboxed environments
      }
    }
  }, []);

  // Sync Browser Back / Forward buttons & manually edited URL hashes on Web
  useEffect(() => {
    if (typeof window === 'undefined' || Capacitor.isNativePlatform()) return;
    const applyLocationHash = () => {
      const parsed = parseHashRoute(window.location.hash);
      setActiveTab(parsed.tab);
      setAzkarInitialSection(parsed.azkarSection);
      setNamesInitialMode(parsed.namesMode);
      setSelectedSurahNumber(parsed.surahNumber);
      setSelectedAyahNumber(parsed.ayahNumber);
      if (parsed.tab !== 'quran' || !parsed.surahNumber) {
        setIsReadingSurah(false);
      }
    };
    window.addEventListener('popstate', applyLocationHash);
    window.addEventListener('hashchange', applyLocationHash);
    return () => {
      window.removeEventListener('popstate', applyLocationHash);
      window.removeEventListener('hashchange', applyLocationHash);
    };
  }, []);

  // Dynamic browser page title per section
  useEffect(() => {
    if (typeof document === 'undefined' || Capacitor.isNativePlatform()) return;
    const titleMap = t.tabTitles as Record<string, string>;
    const sectionTitle = titleMap[activeTab];
    document.title =
      activeTab === 'home' || !sectionTitle
        ? "Nurul Islam — Qur'oni Karim, Namoz vaqtlari, Allomalar va Hikmatlar"
        : `${sectionTitle} — Nurul Islam`;
  }, [activeTab, t.tabTitles]);

  const navigateToTab = useCallback(
    (nextTab: string) => {
      let nextAzkar: HubSection = azkarInitialSection;
      let nextNames: 'list' | 'quiz' = namesInitialMode;
      if (nextTab === 'azkar') {
        nextAzkar = 'hub';
        setAzkarInitialSection('hub');
      } else if (nextTab.startsWith('azkar:')) {
        const sub = nextTab.slice('azkar:'.length) as HubSection;
        nextAzkar = sub;
        setAzkarInitialSection(sub);
        nextTab = 'azkar';
      } else if (nextTab === 'names') {
        nextNames = 'list';
        setNamesInitialMode('list');
      } else if (nextTab === 'names:quiz') {
        nextNames = 'quiz';
        setNamesInitialMode('quiz');
        nextTab = 'names';
      }
      if (nextTab !== activeTab) {
        tabHistoryRef.current = [...tabHistoryRef.current.slice(-19), activeTab];
        setActiveTab(nextTab);
      }
      surahReturnTabRef.current = null;
      setSurahReturnTab(null);
      if (nextTab !== 'quran') {
        setSelectedSurahNumber(null);
        setSelectedAyahNumber(null);
        setIsReadingSurah(false);
      }
      if (nextTab !== 'library') {
        setIsReadingBook(false);
      }
      pushWebHash({
        tab: nextTab,
        azkarSection: nextTab === 'azkar' ? nextAzkar : 'hub',
        namesMode: nextTab === 'names' ? nextNames : 'list',
        surahNumber: nextTab === 'quran' ? selectedSurahNumber : null,
        ayahNumber: nextTab === 'quran' ? selectedAyahNumber : null,
      });
    },
    [activeTab, azkarInitialSection, namesInitialMode, pushWebHash, selectedAyahNumber, selectedSurahNumber]
  );

  const handleBack = useCallback((): boolean => {
    if (isUpdateModalOpen) {
      if (!updateRelease?.forceUpdate) {
        handleDismissUpdateModal();
      }
      return true;
    }
    if (isCityModalOpen) {
      setIsCityModalOpen(false);
      return true;
    }
    if (showOnboarding) {
      return true;
    }

    const backEvent = new CustomEvent('nq:android-back', { cancelable: true });
    const notCanceled = window.dispatchEvent(backEvent);
    if (!notCanceled) {
      return true;
    }

    if (tabHistoryRef.current.length > 0) {
      const prevTab = tabHistoryRef.current[tabHistoryRef.current.length - 1];
      tabHistoryRef.current = tabHistoryRef.current.slice(0, -1);
      setActiveTab(prevTab);
      if (prevTab !== 'quran') {
        setSelectedSurahNumber(null);
        setIsReadingSurah(false);
      }
      if (prevTab !== 'library') {
        setIsReadingBook(false);
      }
      pushWebHash({
        tab: prevTab,
        azkarSection: prevTab === 'azkar' ? azkarInitialSection : 'hub',
        namesMode: prevTab === 'names' ? namesInitialMode : 'list',
        surahNumber: null,
        ayahNumber: null,
      });
      return true;
    }

    if (activeTab !== 'home') {
      setActiveTab('home');
      setSelectedSurahNumber(null);
      setIsReadingSurah(false);
      setIsReadingBook(false);
      pushWebHash({
        tab: 'home',
        azkarSection: 'hub',
        namesMode: 'list',
        surahNumber: null,
        ayahNumber: null,
      });
      return true;
    }

    return false;
  }, [activeTab, azkarInitialSection, handleDismissUpdateModal, isCityModalOpen, isUpdateModalOpen, namesInitialMode, pushWebHash, showOnboarding, updateRelease?.forceUpdate]);

  // Android hardware / gesture back button support
  useEffect(() => {
    const win = window as Window & { __nqOnAndroidBack?: () => boolean };
    win.__nqOnAndroidBack = handleBack;
    return () => {
      delete win.__nqOnAndroidBack;
    };
  }, [handleBack]);

  // User Preferences
  const [currentCity, setCurrentCity] = useState<Coordinates>(() => {
    try {
      const saved = localStorage.getItem('nq_city');
      if (saved) {
        const parsed = JSON.parse(saved) as Coordinates;
        if (parsed && typeof parsed.cityName === 'string') {
          const cleanedName =
            parsed.countryName === 'Uzbekistan'
              ? cleanModernUzPlaceName(parsed.cityName)
              : parsed.cityName;
          if (cleanedName !== parsed.cityName) {
            const migrated = { ...parsed, cityName: cleanedName };
            localStorage.setItem('nq_city', JSON.stringify(migrated));
            return migrated;
          }
          return parsed;
        }
      }
    } catch {
      // ignore parse errors
    }
    return DEFAULT_CITY; // Default: Tashkent
  });
  const [, setCityCatalogVersion] = useState(0);

  // Zero-spinner background prefetch of top tabs once Home settles (respects Data Saver)
  useEffect(() => {
    if (showOnboarding) return;
    return scheduleIdleTabPrefetch();
  }, [showOnboarding]);

  // If saved location is a non-capital Uzbekistan district, hydrate full district labels lazily on idle
  useEffect(() => {
    if (
      currentCity.countryName === 'Uzbekistan' &&
      !isLocationKnownInCatalog(currentCity.cityName)
    ) {
      let alive = true;
      void loadFullLocationCatalog().then(() => {
        if (alive) setCityCatalogVersion((v) => v + 1);
      });
      return () => {
        alive = false;
      };
    }
  }, [currentCity.cityName, currentCity.countryName]);

  const [calcMethod, setCalcMethod] = useState<CalcMethod>(() => {
    return (localStorage.getItem('nq_calcmethod') as CalcMethod) || 'Uzbekistan';
  });

  const asrMethod: AsrMethod = 'Hanafi';

  const [selectedTranslation, setSelectedTranslation] = useState<TranslationId>(() => {
    return (localStorage.getItem('nq_translation') as TranslationId) || 'uz_mansur';
  });

  const [bookmarks, setBookmarks] = useState<Bookmark[]>(() => {
    try {
      const saved = localStorage.getItem('nq_bookmarks');
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const handleSelectCity = useCallback((nextCity: Coordinates) => {
    userSelectedCityRef.current = true;
    setCurrentCity(nextCity);
    try {
      localStorage.setItem('nq_city', JSON.stringify(nextCity));
    } catch {
      // Ignore storage error
    }
  }, []);

  // First-visit silent HTTPS IP geolocation on public Web so visitors outside Tashkent get accurate prayer times automatically
  useEffect(() => {
    if (hadSavedCityOnBootRef.current || Capacitor.isNativePlatform()) return;
    const isDesktopApp =
      typeof window !== 'undefined' &&
      (new URLSearchParams(window.location.search).get('desktop') === '1' ||
        Boolean((window as Window & { __NQ_LINUX_DESKTOP__?: boolean }).__NQ_LINUX_DESKTOP__));
    if (isDesktopApp) return;
    try {
      if (localStorage.getItem('nq_geoip_tried_v1') === '1') return;
      localStorage.setItem('nq_geoip_tried_v1', '1');
    } catch {
      return;
    }

    let cancelled = false;
    const detectByIp = async () => {
      const endpoints = ['https://ipinfo.io/json', 'https://ipwho.is/'];
      for (const url of endpoints) {
        if (cancelled || userSelectedCityRef.current) return;
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 3500);
        try {
          const res = await fetch(url, { cache: 'no-store', signal: controller.signal });
          if (!res.ok) continue;
          const data = (await res.json()) as {
            latitude?: number | string;
            longitude?: number | string;
            lat?: number | string;
            lon?: number | string;
            loc?: string;
          };
          let lat = Number(data.latitude ?? data.lat);
          let lng = Number(data.longitude ?? data.lon);
          if ((!Number.isFinite(lat) || !Number.isFinite(lng)) && typeof data.loc === 'string') {
            const parts = data.loc.split(',');
            if (parts.length === 2) {
              lat = Number(parts[0]);
              lng = Number(parts[1]);
            }
          }
          if (Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)) {
            if (cancelled || userSelectedCityRef.current) return;
            const nearest = findNearestCity(lat, lng);
            const resolved = await resolveRegionFromCoords(lat, lng, language);
            if (cancelled || userSelectedCityRef.current) return;
            const nextCity: Coordinates = {
              cityName: resolved.cityName,
              countryName: resolved.countryName,
              latitude: lat,
              longitude: lng,
              timezone:
                resolved.timezone ||
                Intl.DateTimeFormat().resolvedOptions().timeZone ||
                nearest.timezone,
              region: resolved.region || nearest.region,
              subtitle: resolved.subtitle,
            };
            setCurrentCity(nextCity);
            try {
              localStorage.setItem('nq_city', JSON.stringify(nextCity));
            } catch {
              // Ignore storage error
            }
            return;
          }
        } catch {
          // Silently try next endpoint; Tashkent default stays intact if offline
        } finally {
          window.clearTimeout(timer);
        }
      }
    };

    const startTimer = window.setTimeout(() => {
      void detectByIp();
    }, 900);
    return () => {
      cancelled = true;
      window.clearTimeout(startTimer);
    };
  }, [language]);

  // Save changes to localStorage (only persist nq_city once onboarding is done so fresh installs cannot bypass onboarding)
  useEffect(() => {
    if (showOnboarding) return;
    try {
      localStorage.setItem('nq_city', JSON.stringify(currentCity));
    } catch {
      // Ignore storage error
    }
  }, [currentCity, showOnboarding]);

  useEffect(() => {
    localStorage.setItem('nq_calcmethod', calcMethod);
  }, [calcMethod]);

  useEffect(() => {
    localStorage.setItem('nq_asrmethod', 'Hanafi');
  }, []);

  useEffect(() => {
    localStorage.setItem('nq_translation', selectedTranslation);
  }, [selectedTranslation]);

  useEffect(() => {
    localStorage.setItem('nq_bookmarks', JSON.stringify(bookmarks));
  }, [bookmarks]);

  // Automatic Zero-Login Cloud Progress Backup & Reinstall Auto-Restore
  useEffect(() => {
    const hydrateFromRestoredStorage = () => {
      try {
        if (localStorage.getItem('nq_onboarding_done') === '1') {
          setShowOnboarding(false);
        }
        const savedLang = localStorage.getItem('nq_language') as AppLanguage | null;
        if (savedLang && ['uz_lat', 'uz_cyr', 'ru', 'en'].includes(savedLang)) {
          setLanguage(savedLang);
        }
        const savedTheme = localStorage.getItem('nq_theme');
        if (savedTheme === 'day' || savedTheme === 'night') {
          setTheme(savedTheme);
        }
        const savedCity = localStorage.getItem('nq_city');
        if (savedCity) {
          const parsedCity = JSON.parse(savedCity) as Coordinates;
          if (parsedCity && typeof parsedCity.cityName === 'string') {
            userSelectedCityRef.current = true;
            setCurrentCity(parsedCity);
          }
        }
        const savedCalc = localStorage.getItem('nq_calcmethod') as CalcMethod | null;
        if (savedCalc) setCalcMethod(savedCalc);
        const savedTr = localStorage.getItem('nq_translation') as TranslationId | null;
        if (savedTr) setSelectedTranslation(savedTr);
        const savedBm = localStorage.getItem('nq_bookmarks');
        if (savedBm) {
          const parsedBm = JSON.parse(savedBm);
          if (Array.isArray(parsedBm)) setBookmarks(parsedBm);
        }
        setAlertPrefs(loadAlertPrefs());
      } catch {
        // ignore parse errors
      }
    };

    installAutoProgressInterceptor();
    window.addEventListener(PROGRESS_RESTORED_EVENT, hydrateFromRestoredStorage);
    const unsubPrompt = subscribeRestorePrompt((cand) => setRestoreCandidate(cand));
    void syncOrAutoRestoreProgress({ force: true });

    let debounceTimer: number | undefined;
    const scheduleProgressSync = () => {
      if (debounceTimer) window.clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(() => {
        void syncOrAutoRestoreProgress();
      }, 2500);
    };

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        void syncOrAutoRestoreProgress();
      }
    };

    window.addEventListener(ACTIVITY_UPDATED_EVENT, scheduleProgressSync);
    document.addEventListener('visibilitychange', onVisibility);
    const periodicId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void syncOrAutoRestoreProgress();
      }
    }, 20_000);

    return () => {
      unsubPrompt();
      window.removeEventListener(PROGRESS_RESTORED_EVENT, hydrateFromRestoredStorage);
      window.removeEventListener(ACTIVITY_UPDATED_EVENT, scheduleProgressSync);
      document.removeEventListener('visibilitychange', onVisibility);
      if (debounceTimer) window.clearTimeout(debounceTimer);
      window.clearInterval(periodicId);
    };
  }, [setLanguage, setTheme]);

  useEffect(() => {
    if (showOnboarding) return;
    const timer = window.setTimeout(() => {
      void syncOrAutoRestoreProgress();
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [bookmarks, currentCity.cityName, calcMethod, selectedTranslation, language, isDay, alertPrefs.enabled, showOnboarding]);

  // Track cumulative Quran listening duration while native Android audio plays (webQuranPlayer tracks its own)
  useEffect(() => {
    if (!hasNativeQuranAudioBridge() || !nativeAudioState.active || !nativeAudioState.isPlaying) return;
    const id = window.setInterval(() => {
      addQuranListenSeconds(5);
    }, 5000);
    return () => window.clearInterval(id);
  }, [nativeAudioState.active, nativeAudioState.isPlaying]);

  // Live Remote Config, Broadcasts & Per-Device Directives Sync (Instant on focus/visibility + 15s foreground poll)
  useEffect(() => {
    const unsubCfg = subscribeRemoteAppConfig(setRemoteConfig);
    const unsubDir = subscribeDeviceDirective(setDeviceDirective);
    return () => {
      unsubCfg();
      unsubDir();
    };
  }, []);

  useEffect(() => {
    const runSync = (force = false) => {
      if (!force && document.visibilityState !== 'visible') return;
      void syncAppLive({ language, city: currentCity.cityName, force });
    };
    runSync(true);

    const onVis = () => {
      if (document.visibilityState === 'visible') runSync(false);
    };
    const onFocus = () => runSync(false);
    const onOnline = () => runSync(true);

    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', onFocus);
    window.addEventListener('online', onOnline);
    const pollId = window.setInterval(() => runSync(false), 15_000);

    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('online', onOnline);
      window.clearInterval(pollId);
    };
  }, [language, currentCity.cityName]);

  // Listen for remote Owner 'force_update' command
  useEffect(() => {
    const onRemoteForceUpdate = () => {
      void handleCheckUpdate(false, true);
    };
    window.addEventListener(REMOTE_FORCE_UPDATE_EVENT, onRemoteForceUpdate);
    return () => window.removeEventListener(REMOTE_FORCE_UPDATE_EVENT, onRemoteForceUpdate);
  }, [handleCheckUpdate]);

  // Smart In-App 5-Star Rating Funnel (evaluated once per boot after minOpens, or opened from Settings)
  const reviewEvaluatedRef = useRef(false);
  useEffect(() => {
    const onOpenRating = () => {
      setRatingStars(5);
      setRatingComment('');
      setRatingSubmitted(false);
      setShowReviewPrompt(true);
    };
    window.addEventListener('nq:open-rating-modal', onOpenRating);
    return () => window.removeEventListener('nq:open-rating-modal', onOpenRating);
  }, []);

  useEffect(() => {
    if (reviewEvaluatedRef.current || showOnboarding) return;
    reviewEvaluatedRef.current = true;
    if (recordAppOpenAndShouldPromptReview(getCachedRemoteAppConfig())) {
      const tId = window.setTimeout(() => {
        setRatingStars(5);
        setRatingComment('');
        setRatingSubmitted(false);
        setShowReviewPrompt(true);
      }, 4500);
      return () => window.clearTimeout(tId);
    }
  }, [showOnboarding]);

  const handleSubmitInAppRating = async (e: React.FormEvent) => {
    e.preventDefault();
    if (ratingSending) return;
    setRatingSending(true);
    const starsStr = '★'.repeat(ratingStars) + '☆'.repeat(Math.max(0, 5 - ratingStars));
    const msg = ratingComment.trim()
      ? `[Baho: ${ratingStars}/5 ${starsStr}] ${ratingComment.trim()}`
      : `[Baho: ${ratingStars}/5 ${starsStr}] Foydalanuvchi ilova ichida ${ratingStars} yulduz baho berdi.`;
    await submitUserFeedback({
      category: 'suggestion',
      message: msg,
      language,
      city: currentCity.cityName,
      region: currentCity.region || '',
      country: currentCity.countryName || '',
    }).catch(() => {});
    markReviewPromptAction('rated');
    setRatingSending(false);
    setRatingSubmitted(true);
    if (ratingStars >= 4) {
      launchNativeInAppReview();
    }
    window.setTimeout(() => {
      setShowReviewPrompt(false);
      setRatingSubmitted(false);
    }, 1500);
  };

  useEffect(() => {
    const send = () => {
      const locInfo = getLocalizedCityLabel(
        currentCity.cityName,
        currentCity.countryName,
        'uz_lat',
        currentCity.region
      );
      void sendAnonymousHeartbeat({
        language,
        city: currentCity.cityName,
        region: locInfo.region || '',
        district: currentCity.subtitle || '',
        country: currentCity.countryName || '',
        theme: isDay ? 'day' : 'night',
      });
    };
    const timer = window.setTimeout(send, 3200);
    window.addEventListener(HOME_PAGE2_LEARNED_EVENT, send);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(HOME_PAGE2_LEARNED_EVENT, send);
    };
  }, [language, currentCity.cityName, currentCity.countryName, currentCity.region, currentCity.subtitle, isDay]);

  // Auto-resolve any previously saved generic GPS label to an actual region name
  useEffect(() => {
    const isGenericLabel =
      currentCity.countryName === 'GPS Coordinates' ||
      currentCity.cityName === 'Detected Location' ||
      currentCity.cityName === 'Current Location';

    if (isGenericLabel) {
      resolveRegionFromCoords(currentCity.latitude, currentCity.longitude, language).then((resolved) => {
        setCurrentCity((prev) => ({
          ...prev,
          cityName: resolved.cityName,
          countryName: resolved.countryName,
          timezone: resolved.timezone || prev.timezone,
          region: resolved.region || prev.region,
          subtitle: resolved.subtitle,
        }));
      });
    }
  }, [currentCity.cityName, currentCity.countryName, currentCity.latitude, currentCity.longitude, language]);

  // Handle GPS detection and resolve to human-readable village, district, or city name (with IP geolocation fallback for Linux Desktop / PCs without GPS hardware)
  const handleDetectGPS = (): Promise<{ ok: boolean }> => {
    const applyCoords = async (latitude: number, longitude: number): Promise<{ ok: boolean }> => {
      const nearest = findNearestCity(latitude, longitude);
      const provisional: Coordinates = {
        cityName: nearest.cityName,
        countryName: nearest.countryName,
        latitude,
        longitude,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || nearest.timezone,
        region: nearest.region,
      };
      setCurrentCity(provisional);
      const resolved = await resolveRegionFromCoords(latitude, longitude, language);
      const finalCity: Coordinates = {
        cityName: resolved.cityName,
        countryName: resolved.countryName,
        latitude,
        longitude,
        timezone: resolved.timezone || nearest.timezone,
        region: resolved.region || nearest.region,
        subtitle: resolved.subtitle,
      };
      handleSelectCity(finalCity);
      return { ok: true };
    };

    const tryIpGeolocationFallback = async (): Promise<{ ok: boolean }> => {
      const endpoints = [
        '/__desktop_geoip',
        'https://ipinfo.io/json',
        'https://ipwho.is/',
      ];
      for (const url of endpoints) {
        try {
          const res = await fetch(url, { cache: 'no-store' });
          if (!res.ok) continue;
          const data = (await res.json()) as {
            ok?: boolean;
            latitude?: number | string;
            longitude?: number | string;
            lat?: number | string;
            lon?: number | string;
            loc?: string;
          };
          let lat = Number(data.latitude ?? data.lat);
          let lng = Number(data.longitude ?? data.lon);
          if ((!Number.isFinite(lat) || !Number.isFinite(lng)) && typeof data.loc === 'string') {
            const parts = data.loc.split(',');
            if (parts.length === 2) {
              lat = Number(parts[0]);
              lng = Number(parts[1]);
            }
          }
          if (Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)) {
            return await applyCoords(lat, lng);
          }
        } catch {
          // try next endpoint
        }
      }
      return { ok: false };
    };

    const isDesktopShell =
      typeof window !== 'undefined' &&
      (new URLSearchParams(window.location.search).get('desktop') === '1' ||
        Boolean((window as Window & { __NQ_LINUX_DESKTOP__?: boolean }).__NQ_LINUX_DESKTOP__));
    const isNativeMobile = Capacitor.isNativePlatform() || isNativeAndroidBridgeAvailable();

    if (isDesktopShell || !('geolocation' in navigator)) {
      return tryIpGeolocationFallback();
    }

    const requestBrowserOrWebviewGps = (highAccuracy: boolean, timeoutMs: number, maxAgeMs: number) =>
      new Promise<{ ok: boolean; lat?: number; lng?: number }>((resolve) => {
        let settled = false;
        const guardTimer = window.setTimeout(() => {
          if (settled) return;
          settled = true;
          resolve({ ok: false });
        }, timeoutMs + 500);

        navigator.geolocation.getCurrentPosition(
          (pos) => {
            if (settled) return;
            settled = true;
            window.clearTimeout(guardTimer);
            resolve({
              ok: true,
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
            });
          },
          () => {
            if (settled) return;
            settled = true;
            window.clearTimeout(guardTimer);
            resolve({ ok: false });
          },
          { enableHighAccuracy: highAccuracy, timeout: timeoutMs, maximumAge: maxAgeMs }
        );
      });

    return (async (): Promise<{ ok: boolean }> => {
      // 1. On native Android, wait for the user to respond to the OS Location Permission prompt BEFORE starting any GPS timeout!
      if (isNativeAndroidBridgeAvailable()) {
        if (!checkNativeLocationPermission()) {
          const granted = await requestNativeLocationPermission();
          if (!granted) {
            return { ok: false };
          }
        }

        // 2. Check Android's native LocationManager (fused / GPS / cell-tower / Wi-Fi) for an instant sub-second fix
        const fastLoc = getNativeFastLocation();
        if (
          fastLoc.ok &&
          typeof fastLoc.lat === 'number' &&
          typeof fastLoc.lng === 'number' &&
          (fastLoc.ageMs ?? 0) <= 30 * 60 * 1000
        ) {
          const applied = await applyCoords(fastLoc.lat, fastLoc.lng);
          // Also trigger a silent high-accuracy satellite refinement in the background if cached fix is older than 2 min
          if ((fastLoc.ageMs ?? 0) > 2 * 60 * 1000 || (fastLoc.acc ?? 0) > 400) {
            void requestBrowserOrWebviewGps(true, 9000, 30000).then((fresh) => {
              if (fresh.ok && typeof fresh.lat === 'number' && typeof fresh.lng === 'number') {
                void applyCoords(fresh.lat, fresh.lng);
              }
            });
          }
          return applied;
        }
      }

      // 3. Try high-accuracy satellite GPS (10s timeout so cold GPS after permission grant has plenty of time)
      const highAcc = await requestBrowserOrWebviewGps(true, 10000, 60000);
      if (highAcc.ok && typeof highAcc.lat === 'number' && typeof highAcc.lng === 'number') {
        return await applyCoords(highAcc.lat, highAcc.lng);
      }

      // 4. Indoor fallback: try OS coarse / cell-tower / Wi-Fi geolocation (accurately detects regional cities like Jizzakh indoors)
      const coarseAcc = await requestBrowserOrWebviewGps(false, 8000, 300000);
      if (coarseAcc.ok && typeof coarseAcc.lat === 'number' && typeof coarseAcc.lng === 'number') {
        return await applyCoords(coarseAcc.lat, coarseAcc.lng);
      }

      // 5. Never fall back to IP geolocation on native Android phones (Uzbekistan mobile carriers route all regional 4G/5G IPs through Tashkent / Chilonzor!)
      if (isNativeMobile) {
        return { ok: false };
      }

      return await tryIpGeolocationFallback();
    })();
  };

  const handleOpenSurah = useCallback(
    (surahNumber: number, ayahNumber?: number) => {
      setSelectedSurahNumber(surahNumber);
      setSelectedAyahNumber(ayahNumber ?? null);
      setIsReadingSurah(true);
      if (activeTab !== 'quran') {
        surahReturnTabRef.current = activeTab;
        setSurahReturnTab(activeTab);
        tabHistoryRef.current = [...tabHistoryRef.current.slice(-19), activeTab];
        setActiveTab('quran');
      } else {
        surahReturnTabRef.current = null;
        setSurahReturnTab(null);
      }
      pushWebHash({
        tab: 'quran',
        azkarSection: 'hub',
        namesMode: 'list',
        surahNumber,
        ayahNumber: ayahNumber ?? null,
      });
    },
    [activeTab, pushWebHash]
  );

  const handleCloseSurahDetail = useCallback(() => {
    const returnTab = surahReturnTabRef.current;
    surahReturnTabRef.current = null;
    setSurahReturnTab(null);
    setSelectedSurahNumber(null);
    setSelectedAyahNumber(null);
    setIsReadingSurah(false);

    if (returnTab && returnTab !== 'quran') {
      if (tabHistoryRef.current[tabHistoryRef.current.length - 1] === returnTab) {
        tabHistoryRef.current = tabHistoryRef.current.slice(0, -1);
      }
      setActiveTab(returnTab);
      pushWebHash({
        tab: returnTab,
        azkarSection: returnTab === 'azkar' ? azkarInitialSection : 'hub',
        namesMode: returnTab === 'names' ? namesInitialMode : 'list',
        surahNumber: null,
        ayahNumber: null,
      });
      return;
    }

    pushWebHash({
      tab: 'quran',
      azkarSection: 'hub',
      namesMode: 'list',
      surahNumber: null,
      ayahNumber: null,
    });
  }, [azkarInitialSection, namesInitialMode, pushWebHash]);

  const handleTogglePrayerAlerts = useCallback(() => {
    const nextEnabled = !alertPrefs.enabled;
    if (!nextEnabled) {
      setAlertPrefs({ ...DEFAULT_ALERT_PREFS, enabled: false });
      return;
    }

    const enableNow = () => {
      setAlertPrefs({ ...DEFAULT_ALERT_PREFS, enabled: true });
      playPrayerChimePreview();
    };

    if (isNativeAndroidBridgeAvailable() && !checkNativeNotificationPermission()) {
      requestNativeNotificationPermission((granted) => {
        if (granted) enableNow();
      });
      return;
    }

    if (
      !isNativeAndroidBridgeAvailable() &&
      typeof Notification !== 'undefined' &&
      Notification.permission === 'default'
    ) {
      requestNativeNotificationPermission(() => {
        enableNow();
      });
      return;
    }

    enableNow();
  }, [alertPrefs.enabled]);

  // Sync global Quran audio state (Native Android QuranAudioService + persistent Web/Desktop webQuranPlayer)
  useEffect(() => {
    if (!hasNativeQuranAudioBridge()) {
      return webQuranPlayer.subscribe((st) => setNativeAudioState(st));
    }
    const refreshFromNative = () => setNativeAudioState(getNativeAudioState());
    refreshFromNative();
    const unsub = subscribeNativeAudioState((st) => {
      setNativeAudioState(st);
    });
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshFromNative();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    const pending = consumeNativePendingOpen();
    if (pending) {
      setSelectedSurahNumber(pending.surahNumber);
      setSelectedAyahNumber(pending.ayahNumber);
      setActiveTab('quran');
    }
    const win = window as Window & {
      __nqOpenQuranFromNotif?: (surahNumber: number, ayahNumber: number) => void;
    };
    win.__nqOpenQuranFromNotif = (surahNum: number, ayahNum: number) => {
      setSelectedSurahNumber(surahNum);
      setSelectedAyahNumber(Math.max(1, ayahNum));
      setActiveTab('quran');
    };
    return () => {
      unsub();
      document.removeEventListener('visibilitychange', onVisibility);
      if (win.__nqOpenQuranFromNotif) {
        delete win.__nqOpenQuranFromNotif;
      }
    };
  }, []);

  useEffect(() => {
    if (!hasNativeQuranAudioBridge()) {
      return subscribeWebAudioDownloads((map) => setDownloadMap(map));
    }
    return subscribeAllAudioDownloads((map) => setDownloadMap(map));
  }, []);

  // Subscribe to persistent global Live Quran Radio player & prevent audio overlap with Surah audio
  useEffect(() => {
    return quranRadioPlayer.subscribe((st) => setRadioState(st));
  }, []);

  useEffect(() => {
    if (nativeAudioState.isPlaying && quranRadioPlayer.getState().active) {
      quranRadioPlayer.stop();
    }
  }, [nativeAudioState.isPlaying]);

  const [adjVersion, setAdjVersion] = useState(0);

  useEffect(() => {
    const onAdjChange = () => setAdjVersion((v) => v + 1);
    window.addEventListener('nq:prayer-adjustments-changed', onAdjChange);
    return () => window.removeEventListener('nq:prayer-adjustments-changed', onAdjChange);
  }, []);

  useEffect(() => {
    saveAlertPrefs(alertPrefs);
  }, [alertPrefs]);

  useEffect(() => {
    syncNativeAlertsAndWidget({
      currentCity,
      calcMethod,
      asrMethod,
      language,
      t,
      alertPrefs,
    });
  }, [currentCity, calcMethod, asrMethod, language, t, alertPrefs, adjVersion]);

  const handleToggleBookmark = useCallback((surahNumber: number, surahName: string, ayahNumber: number) => {
    const id = `${surahNumber}-${ayahNumber}`;
    setBookmarks(prev => {
      const exists = prev.some(b => b.id === id);
      if (exists) {
        return prev.filter(b => b.id !== id);
      } else {
        return [...prev, { id, surahNumber, surahName, ayahNumber, timestamp: Date.now() }];
      }
    });
  }, []);

  const handleRemoveBookmark = useCallback((id: string) => {
    setBookmarks((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const handleClearBookmarks = useCallback(() => {
    setBookmarks([]);
  }, []);

  const handleResetPreferences = () => {
    setCurrentCity(DEFAULT_CITY);
    setCalcMethod('Uzbekistan');
    setSelectedTranslation('uz_mansur');
    setLanguage('uz_lat');
    setBookmarks([]);
    try {
      localStorage.removeItem('nq_ramadan_fasts');
      localStorage.removeItem('nq_tasbih_stats');
      localStorage.removeItem('nq_tasbih_custom');
      localStorage.removeItem('nq_tasbih_prefs');
      localStorage.removeItem('nq_prayer_adjustments');
      localStorage.removeItem('nq_adhan_reciter');
      resetUserActivity();
      window.dispatchEvent(new Event('nq:prayer-adjustments-changed'));
    } catch {
      // Ignore storage error
    }
  };

  const dayKey = useDayKey();
  const prayerTimes = useMemo(
    () =>
      calculatePrayerTimes(
        new Date(),
        currentCity.latitude,
        currentCity.longitude,
        calcMethod,
        asrMethod,
        currentCity.timezone
      ),
    [dayKey, currentCity.latitude, currentCity.longitude, calcMethod, asrMethod, currentCity.timezone, adjVersion]
  );

  const handleSelectLanguage = (lang: AppLanguage) => {
    setLanguage(lang);
    const meta = LANGUAGE_OPTIONS.find((opt) => opt.id === lang);
    if (meta) {
      setSelectedTranslation(meta.defaultTranslation);
    }
  };

  const activeDownloading = useMemo(() => {
    const entries = Object.entries(downloadMap)
      .map(([k, v]) => ({ surahNumber: Number(k), ...v }))
      .filter((e) => e.status === 'downloading');
    return entries.length > 0 ? entries[0] : null;
  }, [downloadMap]);

  const showGlobalDownloadBanner = Boolean(
    activeDownloading && !(activeTab === 'quran' && isReadingSurah)
  );
  const showMiniPlayer = Boolean(
    nativeAudioState.active && !(activeTab === 'quran' && isReadingSurah)
  );
  const showRadioMiniPlayer = Boolean(
    radioState.active && !showMiniPlayer && activeTab !== 'radio'
  );
  const isSecondaryFooterTab = !['home', 'tasbih', 'quran', 'profile'].includes(activeTab);

  return (
    <>
      <AndroidShell
        activeTab={activeTab}
        activeSubTab={activeTab === 'azkar' ? `azkar:${azkarInitialSection}` : activeTab}
        hideBottomNav={(activeTab === 'quran' && isReadingSurah) || (activeTab === 'library' && isReadingBook)}
        onTabChange={navigateToTab}
        onBack={handleBack}
        onSelectLanguage={handleSelectLanguage}
        topBanner={undefined}
        miniPlayer={
          showGlobalDownloadBanner || showMiniPlayer || showRadioMiniPlayer ? (
            <>
              {showGlobalDownloadBanner && activeDownloading && (
                <div
                  className={`shrink-0 px-3 ${
                    !showMiniPlayer && !showRadioMiniPlayer && isSecondaryFooterTab ? 'pb-2 pt-1' : 'pt-1.5 pb-1'
                  } z-30`}
                >
                  <button
                    type="button"
                    onClick={() => handleOpenSurah(activeDownloading.surahNumber, 1)}
                    className={`w-full rounded-2xl border px-3 py-2 text-left transition ${
                      isDay
                        ? 'bg-white border-[#cde8c3] text-[#0c4703] shadow-xs'
                        : 'bg-slate-900 border-emerald-800/70 text-emerald-300 shadow-sm'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold mb-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <CloudDownload className="w-4 h-4 shrink-0 animate-pulse" />
                        <span className="truncate">
                          {t.features.quran} #{activeDownloading.surahNumber} · {t.updates.downloading}...
                        </span>
                      </div>
                      <span className="font-mono font-bold tabular-nums shrink-0">
                        {activeDownloading.pct}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-black/15 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-200 ${
                          isDay ? 'bg-[#158509]' : 'bg-amber-400'
                        }`}
                        style={{ width: `${Math.max(4, activeDownloading.pct)}%` }}
                      />
                    </div>
                  </button>
                </div>
              )}
              {showMiniPlayer && (
                <QuranMiniPlayer
                  audioState={nativeAudioState}
                  showBottomSafePadding={isSecondaryFooterTab}
                  onOpenSurah={handleOpenSurah}
                />
              )}
              {showRadioMiniPlayer && (
                <RadioMiniPlayer
                  radioState={radioState}
                  showBottomSafePadding={isSecondaryFooterTab}
                  onOpenRadio={() => navigateToTab('radio')}
                />
              )}
            </>
          ) : undefined
        }
      >
        {/* Render Tab Contents inside resilient ErrorBoundary so a stale chunk or tab crash never white-screens the app */}
        <AppErrorBoundary
          scope="tab"
          resetKey={`${activeTab}:${azkarInitialSection}:${selectedSurahNumber ?? ''}`}
          onGoHome={() => navigateToTab('home')}
        >
          {activeTab === 'home' && (
            <HomeTab
              prayerTimes={prayerTimes}
              currentCity={currentCity}
              onOpenSurah={handleOpenSurah}
              onNavigateTab={navigateToTab}
              selectedTranslation={selectedTranslation}
              onOpenCitySelector={() => setIsCityModalOpen(true)}
              isOnboardingOpen={showOnboarding}
              alertsEnabled={alertPrefs.enabled}
              onToggleAlerts={handleTogglePrayerAlerts}
            />
          )}

          {activeTab !== 'home' && activeTab !== 'profile' && (
          <div
            className={
              (activeTab === 'quran' && isReadingSurah) || (activeTab === 'library' && isReadingBook)
                ? 'flex-1 min-h-0 h-full flex flex-col'
                : activeTab === 'ramadan'
                ? 'nq-ramadan-day-scope'
                : undefined
            }
          >
            <Suspense fallback={<DelayedTabFallback />}>
              {activeTab === 'quran' && (
                <QuranTab
                  initialSurahNumber={selectedSurahNumber}
                  initialAyahNumber={selectedAyahNumber}
                  backButtonLabel={surahReturnTab ? t.backLabel : undefined}
                  onCloseSurahDetail={handleCloseSurahDetail}
                  onSurahDetailActiveChange={setIsReadingSurah}
                  selectedTranslation={selectedTranslation}
                  onChangeTranslation={setSelectedTranslation}
                  bookmarks={bookmarks}
                  onToggleBookmark={handleToggleBookmark}
                />
              )}

              {activeTab === 'prayer' && (
                <PrayerTab
                  currentCity={currentCity}
                  onSelectCity={setCurrentCity}
                  calcMethod={calcMethod}
                  onChangeCalcMethod={setCalcMethod}
                  asrMethod={asrMethod}
                  onDetectGPS={handleDetectGPS}
                  onOpenCitySelector={() => setIsCityModalOpen(true)}
                  alertPrefs={alertPrefs}
                  onChangeAlertPrefs={setAlertPrefs}
                />
              )}

              {activeTab === 'qibla' && (
                <QiblaTab
                  currentCity={currentCity}
                  onOpenCitySelector={() => setIsCityModalOpen(true)}
                />
              )}

              {activeTab === 'tasbih' && <TasbihTab />}

              {activeTab === 'azkar' && (
                <AzkarTab
                  onOpenSurah={handleOpenSurah}
                  onNavigateTab={navigateToTab}
                  initialSection={azkarInitialSection}
                />
              )}

              {activeTab === 'names' && (
                <NamesTab initialMode={namesInitialMode} />
              )}

              {activeTab === 'ramadan' && (
                <RamadanTab
                  currentCity={currentCity}
                  prayerTimes={prayerTimes}
                  selectedTranslation={selectedTranslation}
                  onOpenCitySelector={() => setIsCityModalOpen(true)}
                />
              )}

              {activeTab === 'zakat' && (
                <ZakatTab />
              )}

              {activeTab === 'qazo' && (
                <QazoTab />
              )}

              {activeTab === 'guide' && (
                <PrayerGuideTab />
              )}

              {activeTab === 'masjids' && (
                <MasjidsTab
                  currentCity={currentCity}
                  onDetectGPS={handleDetectGPS}
                  onOpenCitySelector={() => setIsCityModalOpen(true)}
                  onOpenEhson={() => navigateToTab('ehson')}
                />
              )}

              {activeTab === 'ehson' && (
                <MasjidEhsonTab
                  currentCity={currentCity}
                  onOpenMasjidsMap={() => navigateToTab('masjids')}
                />
              )}

              {activeTab === 'juma' && (
                <JumaTab
                  prayerTimes={prayerTimes}
                  currentCity={currentCity}
                  onOpenSurah={handleOpenSurah}
                />
              )}

              {activeTab === 'quiz' && <QuizTab />}

              {activeTab === 'hifz' && <HifzTab />}

              {activeTab === 'life' && <LifeGuideTab />}

              {activeTab === 'fiqh' && <FiqhTab />}

              {activeTab === 'tajweed' && <TajweedTab />}

              {activeTab === 'seerah' && <SeerahTab />}

              {activeTab === 'wisdom' && <WisdomTab />}

              {activeTab === 'library' && (
                <LibraryTab onBookOpenChange={setIsReadingBook} />
              )}

              {activeTab === 'radio' && <RadioTab />}

              {activeTab === 'haramain' && <HaramainLiveTab />}
            </Suspense>
          </div>
        )}

        {activeTab === 'profile' && (
          <Suspense fallback={<DelayedTabFallback />}>
            <ProfileTab
              currentCity={currentCity}
              onOpenCitySelector={() => setIsCityModalOpen(true)}
              onDetectGPS={handleDetectGPS}
              calcMethod={calcMethod}
              onChangeCalcMethod={setCalcMethod}
              selectedTranslation={selectedTranslation}
              onChangeTranslation={setSelectedTranslation}
              onSelectLanguage={handleSelectLanguage}
              alertPrefs={alertPrefs}
              onChangeAlertPrefs={setAlertPrefs}
              todayFajrTime={prayerTimes.fajr}
              updateRelease={updateRelease}
              updateStatus={updateStatus}
              updateProgress={updateProgress}
              onCheckUpdate={() => handleCheckUpdate(false)}
              onStartUpdate={handleStartUpdate}
              bookmarks={bookmarks}
              onRemoveBookmark={handleRemoveBookmark}
              onClearBookmarks={handleClearBookmarks}
              onResetPreferences={handleResetPreferences}
              onOpenSurah={handleOpenSurah}
              onNavigateTab={navigateToTab}
              onOpenNamesQuiz={() => navigateToTab('names:quiz')}
            />
          </Suspense>
        )}
        </AppErrorBoundary>
      </AndroidShell>

      {/* First-Run Onboarding Intro (lazy-loaded only for first-run users) */}
      {showOnboarding && (
        <Suspense fallback={null}>
          <OnboardingModal
            isOpen={showOnboarding}
            onFinish={() => {
              try {
                localStorage.setItem('nq_onboarding_done', '1');
                localStorage.removeItem('nq_onboarding_in_progress');
                localStorage.setItem('nq_city', JSON.stringify(currentCity));
              } catch {
                // Ignore storage error
              }
              setShowOnboarding(false);
            }}
            currentCity={currentCity}
            onSelectCity={handleSelectCity}
            onDetectGPS={handleDetectGPS}
            onSelectLanguage={handleSelectLanguage}
            alertPrefs={alertPrefs}
            onChangeAlertPrefs={setAlertPrefs}
          />
        </Suspense>
      )}

      {/* City Selector Modal (lazy-loaded & background-warmed) */}
      {isCityModalOpen && (
        <Suspense fallback={null}>
          <CitySelectorModal
            isOpen={isCityModalOpen}
            onClose={() => setIsCityModalOpen(false)}
            currentCity={currentCity}
            onSelectCity={handleSelectCity}
            onDetectGPS={handleDetectGPS}
          />
        </Suspense>
      )}

      {/* Device Soft-Block / Access Suspension Overlay (Controlled Per-Device from Owner Panel) */}
      {deviceDirective.blocked && (
        <div className="fixed inset-0 z-[95] bg-slate-950/92 backdrop-blur-md flex items-center justify-center p-5">
          <div
            className={`w-full max-w-sm rounded-3xl border p-6 text-center space-y-4 shadow-2xl ${
              isDay
                ? 'bg-white border-rose-200 text-slate-900'
                : 'bg-slate-900 border-rose-800/70 text-slate-100'
            }`}
          >
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 mx-auto flex items-center justify-center">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-base font-extrabold">
                {language === 'ru'
                  ? 'Доступ временно ограничен'
                  : language === 'en'
                  ? 'Access Temporarily Restricted'
                  : language === 'uz_cyr'
                  ? 'Кириш вақтинча чекланган'
                  : 'Kirish vaqtincha cheklangan'}
              </h2>
              <p className={`text-xs leading-relaxed ${isDay ? 'text-slate-600' : 'text-slate-300'}`}>
                {deviceDirective.blockReason ||
                  (language === 'ru'
                    ? 'Для уточнения причины свяжитесь с поддержкой Nurul Islam.'
                    : language === 'en'
                    ? 'Please contact Nurul Islam support for more information.'
                    : language === 'uz_cyr'
                    ? 'Батафсил маълумот учун Nurul Islam қўллаб-қувватлаш хизматига мурожаат қилинг.'
                    : 'Batafsil ma’lumot uchun Nurul Islam qo‘llab-quvvatlash xizmatiga murojaat qiling.')}
              </p>
            </div>
            {remoteConfig.links.telegramUrl && (
              <button
                type="button"
                onClick={() => openExternalUrl(remoteConfig.links.telegramUrl)}
                className="w-full py-2.5 rounded-xl bg-[#158509] hover:bg-[#0c5007] text-white text-xs font-bold transition"
              >
                Telegram · Support
              </button>
            )}
          </div>
        </div>
      )}

      {/* In-App 5-Star Rating & Feedback Modal (Zero leaving the app!) */}
      {showReviewPrompt && !isUpdateModalOpen && !showOnboarding && !deviceDirective.blocked && (
        <div className="fixed inset-0 z-[78] bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-4 animate-in fade-in">
          <form
            onSubmit={handleSubmitInAppRating}
            className={`w-full max-w-sm rounded-3xl border p-5 space-y-4 shadow-2xl ${
              isDay
                ? 'bg-white border-[#dde3ea] text-slate-900'
                : 'bg-slate-900 border-emerald-800/70 text-slate-100'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
                  <Star className="w-5 h-5 fill-current" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold">
                    {language === 'ru'
                      ? 'Оцените Nurul Islam'
                      : language === 'en'
                      ? 'Rate Nurul Islam'
                      : language === 'uz_cyr'
                      ? 'Nurul Islam иловасини баҳоланг'
                      : 'Nurul Islam ilovasini baholang'}
                  </h3>
                  <p className={`text-[11.5px] mt-0.5 ${isDay ? 'text-slate-500' : 'text-slate-400'}`}>
                    {language === 'ru'
                      ? 'Прямо здесь, не выходя из приложения'
                      : language === 'en'
                      ? 'Rate and share feedback right inside the app'
                      : language === 'uz_cyr'
                      ? 'Иловадан чиқмасдан шу ернинг ўзида баҳо беринг'
                      : "Ilovadan chiqmasdan shu yerning o'zida baho bering"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  markReviewPromptAction('later');
                  setShowReviewPrompt(false);
                }}
                className="p-1 rounded-lg opacity-60 hover:opacity-100"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Interactive 1..5 Stars Picker */}
            <div className="flex items-center justify-center gap-2 py-1">
              {[1, 2, 3, 4, 5].map((star) => {
                const active = star <= ratingStars;
                return (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRatingStars(star)}
                    className="p-1.5 rounded-2xl transition-transform active:scale-90"
                    aria-label={`${star} stars`}
                  >
                    <Star
                      className={`w-8 h-8 transition-colors ${
                        active
                          ? 'text-amber-400 fill-amber-400 drop-shadow-xs'
                          : isDay
                          ? 'text-slate-300'
                          : 'text-slate-700'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <textarea
              rows={3}
              maxLength={800}
              value={ratingComment}
              onChange={(e) => setRatingComment(e.target.value)}
              placeholder={
                language === 'ru'
                  ? 'Напишите ваш отзыв или пожелание (необязательно)...'
                  : language === 'en'
                  ? 'Write your thoughts or suggestions (optional)...'
                  : language === 'uz_cyr'
                  ? 'Фикрингиз ёки таклифингизни ёзинг (ихтиёрий)...'
                  : 'Fikringiz yoki taklifingizni yozing (ixtiyoriy)...'
              }
              className={`w-full rounded-2xl border p-3 text-xs leading-relaxed focus:outline-none ${
                isDay
                  ? 'bg-[#f8fafc] border-slate-300 text-slate-900 focus:border-[#158509]'
                  : 'bg-slate-950 border-emerald-900/70 text-white focus:border-amber-400'
              }`}
            />

            {ratingSubmitted ? (
              <p className={`text-xs font-extrabold text-center py-1 ${isDay ? 'text-[#158509]' : 'text-emerald-400'}`}>
                ✓{' '}
                {language === 'ru'
                  ? 'Спасибо! Ваша оценка принята.'
                  : language === 'en'
                  ? 'Thank you! Your rating has been received.'
                  : language === 'uz_cyr'
                  ? 'Раҳмат! Баҳонгиз қабул қилинди 🤲'
                  : 'Rahmat! Bahongiz qabul qilindi 🤲'}
              </p>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      markReviewPromptAction('later');
                      setShowReviewPrompt(false);
                    }}
                    className={`py-2.5 px-3.5 rounded-xl border text-xs font-semibold transition ${
                      isDay
                        ? 'bg-slate-50 border-slate-200 text-slate-600'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    {language === 'ru'
                      ? 'Позже'
                      : language === 'en'
                      ? 'Later'
                      : language === 'uz_cyr'
                      ? 'Кейинроқ'
                      : 'Keyinroq'}
                  </button>
                  <button
                    type="submit"
                    disabled={ratingSending}
                    className={`flex-1 py-2.5 rounded-xl text-xs font-extrabold transition disabled:opacity-50 ${
                      isDay
                        ? 'bg-[#158509] hover:bg-[#0c5007] text-white'
                        : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                    }`}
                  >
                    {ratingSending
                      ? '...'
                      : language === 'ru'
                      ? `Отправить оценку (${ratingStars} ★)`
                      : language === 'en'
                      ? `Submit Rating (${ratingStars} ★)`
                      : language === 'uz_cyr'
                      ? `Баҳони юбориш (${ratingStars} ★)`
                      : `Bahoni yuborish (${ratingStars} ★)`}
                  </button>
                </div>

                {ratingStars >= 4 && (
                  <button
                    type="button"
                    onClick={() => {
                      markReviewPromptAction('rated');
                      openPlayStoreRatingPage();
                      setShowReviewPrompt(false);
                    }}
                    className={`w-full py-2 rounded-xl border text-[11.5px] font-bold transition ${
                      isDay
                        ? 'bg-[#eef9ea] border-[#c5e8bc] text-[#0c4703] hover:bg-[#e1f5db]'
                        : 'bg-emerald-950/70 border-emerald-700/70 text-emerald-300 hover:bg-emerald-900/70'
                    }`}
                  >
                    {language === 'ru'
                      ? 'Открыть Google Play и оставить отзыв ↗'
                      : language === 'en'
                      ? 'Rate directly on Google Play Store ↗'
                      : language === 'uz_cyr'
                      ? 'Google Play орқали баҳолаш ↗'
                      : "Google Play orqali baholash ↗"}
                  </button>
                )}
              </div>
            )}
          </form>
        </div>
      )}

      {/* In-App Self-Update Modal */}
      {isUpdateModalOpen && updateRelease && (
        <div className="fixed inset-0 z-[70] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div
            className={`w-full max-w-sm rounded-3xl border p-5 space-y-4 shadow-2xl ${
              isDay
                ? 'bg-white border-[#dde3ea] text-slate-900'
                : 'bg-slate-900 border-emerald-700/70 text-slate-100'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div
                  className={`p-2.5 rounded-2xl ${
                    isDay ? 'bg-[#eef9ea] text-[#158509]' : 'bg-emerald-950 text-amber-400'
                  }`}
                >
                  <ArrowDownCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold">{t.updates.newVersionAvailable}</h3>
                  <p className={`text-xs font-mono ${isDay ? 'text-[#0c4703]' : 'text-amber-300'}`}>
                    v{updateRelease.versionName} ({updateRelease.versionCode})
                  </p>
                </div>
              </div>

              {!updateRelease.forceUpdate && updateStatus !== 'downloading' && (
                <button
                  type="button"
                  onClick={handleDismissUpdateModal}
                  className={`p-1.5 rounded-xl ${
                    isDay ? 'text-slate-400 hover:text-slate-700' : 'text-slate-400 hover:text-white'
                  }`}
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {updateRelease.forceUpdate && (
              <div
                className={`px-3 py-2 rounded-xl border text-[11px] font-semibold ${
                  isDay
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-amber-950/60 border-amber-500/40 text-amber-200'
                }`}
              >
                {language === 'ru'
                  ? 'Для продолжения работы необходимо обновить приложение до новой версии.'
                  : language === 'en'
                  ? 'Please update to the latest version to continue using Nurul Islam.'
                  : language === 'uz_cyr'
                  ? 'Давом этиш учун иловани янги талқинга янгилаш мажбурий.'
                  : 'Davom etish uchun ilovani yangi talqinga yangilash majburiy.'}
              </div>
            )}

            {getReleaseNoteText(updateRelease, language) && (
              <div
                className={`p-3 rounded-2xl border text-xs leading-relaxed ${
                  isDay ? 'bg-[#ecf1f5] border-[#dde3ea] text-slate-700' : 'bg-slate-950 border-emerald-900/50 text-slate-300'
                }`}
              >
                {getReleaseNoteText(updateRelease, language)}
              </div>
            )}

            {updateStatus === 'downloading' && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-mono">
                  <span>{t.updates.downloading}...</span>
                  <span>{updateProgress}%</span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-black/15 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-200 ${
                      isDay ? 'bg-[#158509]' : 'bg-amber-400'
                    }`}
                    style={{ width: `${Math.max(4, updateProgress)}%` }}
                  />
                </div>
              </div>
            )}

            {updateStatus === 'needs_permission' && (
              <p className="text-xs text-amber-600 dark:text-amber-300 font-medium">
                {isDesktopRpmUpdaterSupported()
                  ? language === 'ru'
                    ? 'Для установки обновления введите пароль администратора в системном окне.'
                    : language === 'en'
                    ? 'Administrator password is required in the system prompt to install the RPM update.'
                    : language === 'uz_cyr'
                    ? 'Янгилашни ўрнатиш учун тизим ойнасида администратор паролини киритинг.'
                    : "Yangilashni o'rnatish uchun tizim oynasida administrator parolini kiriting."
                  : t.updates.needsPerm}
              </p>
            )}

            {updateStatus === 'installing' && (
              <p className={`text-xs font-semibold ${isDay ? 'text-[#0c4703]' : 'text-emerald-300'}`}>
                {isDesktopRpmUpdaterSupported()
                  ? language === 'ru'
                    ? 'Установка обновления RPM... Введите пароль администратора; после установки приложение перезапустится автоматически.'
                    : language === 'en'
                    ? 'Installing RPM update... Enter your password in the system prompt; the app will restart automatically.'
                    : language === 'uz_cyr'
                    ? 'RPM янгиланиш ўрнатилмоқда... Тизим ойнасида паролни киритинг, илова автоматик қайта очилади.'
                    : "RPM yangilanish o'rnatilmoqda... Tizim oynasida parolni kiriting, ilova avtomatik qayta ochiladi."
                  : t.updates.installing}
              </p>
            )}

            {updateStatus === 'error' && (
              <p className="text-xs text-rose-500 font-medium">{t.updates.errorMsg}</p>
            )}

            <div className="flex items-center gap-2 pt-1">
              {!updateRelease.forceUpdate && (
                <button
                  type="button"
                  onClick={handleDismissUpdateModal}
                  disabled={updateStatus === 'downloading' || updateStatus === 'installing'}
                  className={`flex-1 py-2.5 rounded-xl border text-xs font-semibold transition disabled:opacity-40 ${
                    isDay
                      ? 'bg-[#ecf1f5] border-[#dde3ea] text-slate-700'
                      : 'bg-slate-950 border-slate-800 text-slate-300'
                  }`}
                >
                  {t.updates.laterBtn}
                </button>
              )}

              <button
                type="button"
                onClick={handleStartUpdate}
                disabled={updateStatus === 'downloading' || updateStatus === 'installing'}
                className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition disabled:opacity-50 ${
                  isDay
                    ? 'bg-[#158509] hover:bg-[#0c5007] text-white'
                    : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                }`}
              >
                {updateStatus === 'downloading'
                  ? `${updateProgress}%`
                  : updateStatus === 'installing'
                  ? t.updates.installing
                  : t.updates.updateNowBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 1-Tap Launch Auto-Restore Modal when previous data is detected on a wiped/reinstalled app */}
      {restoreCandidate && (
        <div className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div
            className={`w-full max-w-sm rounded-3xl border p-5 space-y-4 shadow-2xl ${
              isDay
                ? 'bg-white border-[#dde3ea] text-slate-900'
                : 'bg-slate-900 border-emerald-700/70 text-slate-100'
            }`}
          >
            <div className="flex items-start gap-3">
              <div
                className={`p-2.5 rounded-2xl shrink-0 ${
                  isDay ? 'bg-[#eef9ea] text-[#158509]' : 'bg-emerald-950 text-amber-400'
                }`}
              >
                <CloudDownload className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold">
                  {language === 'ru'
                    ? 'Восстановить ваши прежние данные?'
                    : language === 'en'
                    ? 'Restore your previous data?'
                    : language === 'uz_cyr'
                    ? 'Аввалги маълумотларингизни тиклаймизми?'
                    : "Avvalgi ma'lumotlaringizni tiklaymizmi?"}
                </h3>
                <p className={`text-xs mt-1 leading-relaxed ${isDay ? 'text-slate-600' : 'text-slate-300'}`}>
                  {language === 'ru'
                    ? 'Похоже, вы удалили и заново установили приложение — поэтому ваши зикры в тасбихе, результаты тестов и викторин, закладки Корана и книги сейчас могут не отображаться. Хотите восстановить их?'
                    : language === 'en'
                    ? 'You might have deleted and reinstalled this app, so your Tasbih counts, quiz test results, Quran bookmarks, and books may not be shown here yet. Do you want to restore them?'
                    : language === 'uz_cyr'
                    ? 'Сиз иловани ўчириб қайта ўрнатган кўринасиз — шу сабабли тасбеҳ зикрларингиз, тест ва викторина натижаларингиз, Қуръон хатчўпларингиз ҳамда китобларингиз ҳозир кўринмаслиги мумкин. Уларни қайта тиклашни хоҳлайсизми?'
                    : "Siz ilovani o'chirib qayta o'rnatgan ko'rinasiz — shu sababli tasbeh zikrlaringiz, test va viktorina natijalaringiz, Qur'on xatcho'plaringiz hamda kitoblaringiz hozir ko'rinmasligi mumkin. Ularni qayta tiklashni xohlaysizmi?"}
                </p>
              </div>
            </div>

            {/* Summary of detected backup */}
            <div
              className={`p-3 rounded-2xl border space-y-1.5 text-xs ${
                isDay
                  ? 'bg-[#f6faf5] border-[#dce9d9] text-slate-800'
                  : 'bg-slate-950/90 border-emerald-900/60 text-slate-200'
              }`}
            >
              {(restoreCandidate.summary.handle || restoreCandidate.summary.city) && (
                <div className="font-bold flex items-center justify-between gap-2">
                  <span>{restoreCandidate.summary.handle || restoreCandidate.recoveryCode}</span>
                  {restoreCandidate.summary.city && (
                    <span className={isDay ? 'text-[#0c4703]' : 'text-amber-300'}>
                      {restoreCandidate.summary.city}
                    </span>
                  )}
                </div>
              )}
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {restoreCandidate.summary.completedSurahs > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold ${
                      isDay ? 'bg-white border border-[#c5e8bc] text-[#0c4703]' : 'bg-emerald-950 text-emerald-300'
                    }`}
                  >
                    {restoreCandidate.summary.completedSurahs} sura
                  </span>
                )}
                {restoreCandidate.summary.bookmarks > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold ${
                      isDay ? 'bg-white border border-[#c5e8bc] text-[#0c4703]' : 'bg-emerald-950 text-emerald-300'
                    }`}
                  >
                    {restoreCandidate.summary.bookmarks}{' '}
                    {language === 'ru' ? 'закл.' : language === 'en' ? 'bookmarks' : "xatcho'p"}
                  </span>
                )}
                {restoreCandidate.summary.tasbihBeads > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold ${
                      isDay ? 'bg-white border border-[#c5e8bc] text-[#0c4703]' : 'bg-emerald-950 text-emerald-300'
                    }`}
                  >
                    {restoreCandidate.summary.tasbihBeads.toLocaleString()} tasbeh
                  </span>
                )}
                {restoreCandidate.summary.namesMastered > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold ${
                      isDay ? 'bg-white border border-[#c5e8bc] text-[#0c4703]' : 'bg-emerald-950 text-emerald-300'
                    }`}
                  >
                    {restoreCandidate.summary.namesMastered}/99 Asma
                  </span>
                )}
                {restoreCandidate.summary.booksStarted > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold ${
                      isDay ? 'bg-white border border-[#c5e8bc] text-[#0c4703]' : 'bg-emerald-950 text-emerald-300'
                    }`}
                  >
                    {restoreCandidate.summary.booksStarted}{' '}
                    {language === 'ru' ? 'кн.' : language === 'en' ? 'books' : 'kitob'}
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-2 pt-0.5">
              <button
                type="button"
                onClick={() => {
                  acceptPendingRestoreCandidate();
                }}
                className={`w-full py-2.5 rounded-xl text-xs font-extrabold transition shadow-sm ${
                  isDay
                    ? 'bg-[#158509] hover:bg-[#0c5007] text-white'
                    : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                }`}
              >
                ✓{' '}
                {language === 'ru'
                  ? 'Да, восстановить всё'
                  : language === 'en'
                  ? 'Yes, Restore My Progress'
                  : language === 'uz_cyr'
                  ? 'Ҳа, барчасини тиклаш'
                  : 'Ha, barchasini tiklash'}
              </button>
              <button
                type="button"
                onClick={() => {
                  dismissPendingRestoreCandidate();
                }}
                className={`w-full py-2 rounded-xl border text-xs font-semibold transition ${
                  isDay
                    ? 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {language === 'ru'
                  ? 'Нет, начать заново'
                  : language === 'en'
                  ? 'No, Start Fresh'
                  : language === 'uz_cyr'
                  ? 'Йўқ, янгидан бошлаш'
                  : "Yo'q, yangidan boshlash"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
