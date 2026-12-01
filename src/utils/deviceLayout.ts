import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';

export interface DeviceLayoutState {
  isCapacitorNative: boolean;
  isDesktopApp: boolean;
  /** True ONLY for desktop/laptop browsers >= 1024px with a fine hover pointer (or the desktop shell). */
  useWidescreenShell: boolean;
  /** True for tablets (Android tablet, iPad, or touch wide viewport) using the tablet touch shell. */
  isTabletViewport: boolean;
  isLandscape: boolean;
  viewportWidth: number;
  viewportHeight: number;
}

export function isDesktopShellFlag(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    new URLSearchParams(window.location.search).get('desktop') === '1' ||
    Boolean((window as Window & { __NQ_LINUX_DESKTOP__?: boolean }).__NQ_LINUX_DESKTOP__)
  );
}

function isMobileOrTabletUserAgent(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/Android|iPad|iPhone|iPod|Tablet|Silk/i.test(ua)) return true;
  // iPadOS 13+ reports Macintosh in UA while still exposing multi-touch points
  return /Macintosh/i.test(ua) && (navigator.maxTouchPoints || 0) > 1;
}

function isTouchOnlyDevice(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  const isCoarsePrimary = window.matchMedia('(pointer: coarse)').matches;
  const hasAnyFinePointer = window.matchMedia('(any-pointer: fine)').matches;
  return isCoarsePrimary && !hasAnyFinePointer;
}

export function computeDeviceLayout(): DeviceLayoutState {
  const isCapacitorNative = Capacitor.isNativePlatform();
  const isDesktopApp = isDesktopShellFlag();
  const vw = typeof window !== 'undefined' ? window.innerWidth : 390;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 844;
  const isLandscape = vw > vh;

  const isDesktopWeb =
    !isCapacitorNative &&
    !isDesktopApp &&
    vw >= 1024 &&
    !isTouchOnlyDevice() &&
    !isMobileOrTabletUserAgent();

  const useWidescreenShell = isDesktopApp || isDesktopWeb;
  // Distinguish real tablets (>= 768px width AND >= 520px height) from landscape phones
  const isTabletViewport = !useWidescreenShell && vw >= 768 && vh >= 520;

  return {
    isCapacitorNative,
    isDesktopApp,
    useWidescreenShell,
    isTabletViewport,
    isLandscape,
    viewportWidth: vw,
    viewportHeight: vh,
  };
}

/**
 * Tracks live viewport, pointer type, and orientation so tablets stay in the touch shell
 * in both portrait and landscape while desktop/laptop monitors use the widescreen sidebar.
 */
export function useDeviceLayout(): DeviceLayoutState {
  const [layout, setLayout] = useState<DeviceLayoutState>(() => computeDeviceLayout());

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const update = () => setLayout(computeDeviceLayout());
    update();

    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);

    const mqWide =
      typeof window.matchMedia === 'function' ? window.matchMedia('(min-width: 1024px)') : null;
    const mqPointer =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: coarse)')
        : null;

    if (mqWide?.addEventListener) mqWide.addEventListener('change', update);
    if (mqPointer?.addEventListener) mqPointer.addEventListener('change', update);

    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      if (mqWide?.removeEventListener) mqWide.removeEventListener('change', update);
      if (mqPointer?.removeEventListener) mqPointer.removeEventListener('change', update);
    };
  }, []);

  return layout;
}
