import { useState, useEffect, useCallback } from 'react';

/**
 * Device detection and persistent cookie utilities for Insight AI
 * Automatically detects phone vs big screen and synchronizes state with browser cookies.
 * Drives whole-app layout, font scaling, navigation layouts, and sidebar mode.
 */

export type DeviceType = 'phone' | 'desktop';
export type ScreenFormat = 'compact' | 'tablet' | 'desktop' | 'ultrawide';

export interface DeviceInfo {
  deviceType: DeviceType;
  screenFormat: ScreenFormat;
  isPhone: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  isTouch: boolean;
  width: number;
  height: number;
  fontScale: 'compact' | 'normal' | 'spacious';
  navLayout: 'phone' | 'desktop';
  isCookieActive: boolean;
  isForcedOverride?: boolean;
}

export const COOKIE_DEVICE_TYPE = 'insight_device_type';
export const COOKIE_SCREEN_FORMAT = 'insight_screen_format';
export const COOKIE_SCREEN_WIDTH = 'insight_screen_width';
export const COOKIE_SCREEN_HEIGHT = 'insight_screen_height';
export const COOKIE_DEVICE_OVERRIDE = 'insight_device_override';

/**
 * Read a cookie by name
 */
export function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp('(^|;\\s*)(' + name + ')=([^;]*)'));
  return match ? decodeURIComponent(match[3]) : null;
}

/**
 * Write a cookie with max-age/expiration
 */
export function setCookie(name: string, value: string, days: number = 30): void {
  if (typeof document === 'undefined') return;
  const expires = new Date(Date.now() + days * 864e5).toUTCString();
  document.cookie = `${name}=${encodeURIComponent(value)}; expires=${expires}; path=/; SameSite=Lax`;
}

/**
 * Remove a cookie
 */
export function removeCookie(name: string): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax`;
}

/**
 * Apply device attributes and responsive CSS custom properties directly to document root
 * This eliminates layout shift on startup and enables seamless CSS/Tailwind adaptation.
 */
export function applyDeviceCookieToDOM(info: DeviceInfo): void {
  if (typeof document === 'undefined') return;

  const root = document.documentElement;
  root.setAttribute('data-device', info.deviceType);
  root.setAttribute('data-screen-format', info.screenFormat);
  root.setAttribute('data-nav-layout', info.navLayout);

  if (info.isPhone) {
    root.style.setProperty('--app-font-scale', '0.92');
    root.style.setProperty('--app-chat-max-width', '100%');
    root.style.setProperty('--app-header-px', '0.75rem');
    root.style.setProperty('--app-cockpit-height', '34px');
    root.style.setProperty('--app-message-bubble-padding', '0.625rem 0.875rem');
    root.classList.add('device-phone');
    root.classList.remove('device-desktop');
  } else {
    root.style.setProperty('--app-font-scale', '1.0');
    root.style.setProperty('--app-chat-max-width', '54rem');
    root.style.setProperty('--app-header-px', '1.5rem');
    root.style.setProperty('--app-cockpit-height', '38px');
    root.style.setProperty('--app-message-bubble-padding', '0.875rem 1.125rem');
    root.classList.add('device-desktop');
    root.classList.remove('device-phone');
  }
}

/**
 * Detect the current device type and screen format, sync to cookies, and update DOM root
 */
export function detectAndSyncDevice(): DeviceInfo {
  if (typeof window === 'undefined') {
    return {
      deviceType: 'desktop',
      screenFormat: 'desktop',
      isPhone: false,
      isTablet: false,
      isDesktop: true,
      isTouch: false,
      width: 1280,
      height: 800,
      fontScale: 'normal',
      navLayout: 'desktop',
      isCookieActive: false,
    };
  }

  const width = window.innerWidth;
  const height = window.innerHeight;
  const isTouch = 
    (typeof navigator !== 'undefined' && (navigator.maxTouchPoints > 0 || 'ontouchstart' in window)) ||
    (typeof window.matchMedia !== 'undefined' && window.matchMedia('(pointer: coarse)').matches);

  const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent.toLowerCase() : '';
  const isMobileUA = /android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini/i.test(userAgent);

  // Check if manual cookie override was set by user
  const override = getCookie(COOKIE_DEVICE_OVERRIDE) as DeviceType | null;

  // Phone criteria: screen width < 768px, or mobile UA with touch
  const detectedIsPhone = width < 768 || (isMobileUA && width < 840);
  const isPhone = override ? override === 'phone' : detectedIsPhone;
  const isTablet = !isPhone && (width >= 768 && width < 1024);
  const isUltrawide = width >= 1920;
  const isDesktop = !isPhone;

  const deviceType: DeviceType = isPhone ? 'phone' : 'desktop';
  
  let screenFormat: ScreenFormat = 'desktop';
  if (width < 640) {
    screenFormat = 'compact';
  } else if (width < 1024) {
    screenFormat = 'tablet';
  } else if (isUltrawide) {
    screenFormat = 'ultrawide';
  } else {
    screenFormat = 'desktop';
  }

  const fontScale: 'compact' | 'normal' | 'spacious' = isPhone ? 'compact' : (isUltrawide ? 'spacious' : 'normal');
  const navLayout: 'phone' | 'desktop' = isPhone ? 'phone' : 'desktop';

  // Persist device type and screen specifications to cookies
  try {
    setCookie(COOKIE_DEVICE_TYPE, deviceType, 30);
    setCookie(COOKIE_SCREEN_FORMAT, screenFormat, 30);
    setCookie(COOKIE_SCREEN_WIDTH, String(width), 30);
    setCookie(COOKIE_SCREEN_HEIGHT, String(height), 30);
  } catch (err) {
    console.warn('Unable to persist device cookies:', err);
  }

  const info: DeviceInfo = {
    deviceType,
    screenFormat,
    isPhone,
    isTablet,
    isDesktop,
    isTouch,
    width,
    height,
    fontScale,
    navLayout,
    isCookieActive: true,
    isForcedOverride: Boolean(override),
  };

  // Sync to document attributes and CSS properties
  applyDeviceCookieToDOM(info);

  return info;
}

/**
 * Manually toggle device type in cookies (useful for previewing or forcing phone vs desktop)
 */
export function toggleDeviceCookieOverride(): DeviceType {
  const current = detectAndSyncDevice();
  const nextType: DeviceType = current.isPhone ? 'desktop' : 'phone';
  setCookie(COOKIE_DEVICE_OVERRIDE, nextType, 30);
  setCookie(COOKIE_DEVICE_TYPE, nextType, 30);
  detectAndSyncDevice();
  return nextType;
}

/**
 * Explicitly set a device type override in cookies ('phone' or 'desktop')
 */
export function setDeviceCookieOverride(type: DeviceType): void {
  setCookie(COOKIE_DEVICE_OVERRIDE, type, 30);
  setCookie(COOKIE_DEVICE_TYPE, type, 30);
  detectAndSyncDevice();
}

/**
 * Reset device override cookie so auto-detection takes over
 */
export function clearDeviceCookieOverride(): void {
  removeCookie(COOKIE_DEVICE_OVERRIDE);
  detectAndSyncDevice();
}

// Initial self-invocation in browser environment to configure DOM root before first paint
if (typeof window !== 'undefined') {
  try {
    detectAndSyncDevice();
  } catch (e) {}
}

/**
 * React Hook that provides reactive device detection synchronized with cookies
 */
export function useDeviceDetection() {
  const [deviceInfo, setDeviceInfo] = useState<DeviceInfo>(() => {
    return detectAndSyncDevice();
  });

  const sync = useCallback(() => {
    const updated = detectAndSyncDevice();
    setDeviceInfo(updated);
  }, []);

  useEffect(() => {
    sync();

    const handleResize = () => {
      sync();
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, [sync]);

  const toggleOverride = useCallback(() => {
    toggleDeviceCookieOverride();
    sync();
  }, [sync]);

  const setOverride = useCallback((type: DeviceType) => {
    setDeviceCookieOverride(type);
    sync();
  }, [sync]);

  const clearOverride = useCallback(() => {
    clearDeviceCookieOverride();
    sync();
  }, [sync]);

  return {
    ...deviceInfo,
    refreshDeviceCookie: sync,
    toggleOverride,
    setOverride,
    clearOverride,
  };
}
