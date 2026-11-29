const DISPLAY_NAME_KEY = 'lged_khulna_team_display_name_v1';
const DESIGNATION_KEY = 'lged_khulna_team_designation_v1';

/**
 * Small per-device profile.
 *
 * Every team member signs in with their own Google account, so the app keeps a
 * friendly name and designation on the device. The name is written next to
 * every change so the team can still tell who updated a scheme row.
 */
export function getLocalDisplayName(): string {
  try {
    return window.localStorage.getItem(DISPLAY_NAME_KEY) || '';
  } catch {
    return '';
  }
}

export function setLocalDisplayName(name: string): void {
  try {
    const clean = name.trim();
    if (clean) {
      window.localStorage.setItem(DISPLAY_NAME_KEY, clean);
    } else {
      window.localStorage.removeItem(DISPLAY_NAME_KEY);
    }
  } catch {
    // Storage unavailable (private mode) - the name is simply not remembered.
  }
}

export function getLocalDesignation(): string {
  try {
    return window.localStorage.getItem(DESIGNATION_KEY) || '';
  } catch {
    return '';
  }
}

export function setLocalDesignation(value: string): void {
  try {
    const clean = value.trim();
    if (clean) {
      window.localStorage.setItem(DESIGNATION_KEY, clean);
    } else {
      window.localStorage.removeItem(DESIGNATION_KEY);
    }
  } catch {
    // Ignore storage errors.
  }
}
