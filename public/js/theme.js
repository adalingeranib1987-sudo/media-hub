/**
 * Theme management (dark/light) with localStorage persistence for MediaHub Pro.
 */
import { createSvgIcon } from './components.js';

const THEME_STORAGE_KEY = 'mh_theme';

const SUN_PATHS = [
  'M12 1v2', 'M12 21v2', 'M4.22 4.22l1.42 1.42', 'M18.36 18.36l1.42 1.42',
  'M1 12h2', 'M21 12h2', 'M4.22 19.78l1.42-1.42', 'M18.36 5.64l1.42-1.42',
  'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z',
];

const MOON_PATHS = ['M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z'];

let currentTheme = 'dark';

function renderThemeIcons() {
  const slots = document.querySelectorAll('.theme-icon-slot');
  for (const slot of slots) {
    slot.replaceChildren(createSvgIcon(currentTheme === 'dark' ? SUN_PATHS : MOON_PATHS, 17));
  }
}

export function getTheme() {
  return currentTheme;
}

export function applyTheme(theme) {
  currentTheme = theme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', currentTheme);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, currentTheme);
  } catch {
    // Ignore storage errors
  }
  renderThemeIcons();
  const themeChoiceBtns = document.querySelectorAll('.theme-choice-btn');
  for (const btn of themeChoiceBtns) {
    btn.classList.toggle('active', btn.dataset.setTheme === currentTheme);
  }
  return currentTheme;
}

export function initTheme() {
  let saved = 'dark';
  try {
    saved = localStorage.getItem(THEME_STORAGE_KEY) || 'dark';
  } catch {
    saved = 'dark';
  }
  return applyTheme(saved);
}

export function toggleTheme() {
  return applyTheme(currentTheme === 'dark' ? 'light' : 'dark');
}
