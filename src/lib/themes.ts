import type { Theme } from '../types';

export const DARK_THEME: Theme = {
  id: 'dark',
  name: 'Dark',
  emoji: '🌙',
  description: 'Dark futuristic city with emerald illumination',
  sky: '#070B10',
  fog: '#0A1020',
  fogNear: 80,
  fogFar: 280,
  ambientColor: '#1a2a3a',
  ambientIntensity: 0.4,
  sunColor: '#4080C0',
  sunIntensity: 0.6,
  sunPosition: [30, 80, 50],
  groundColor: '#0D1117',
  roadColor: '#111820',
  buildingTint: '#10B981',
  buildingTintStrength: 0.08,
  roofColor: '#1a2535',
  windowMultiplier: 1.0,
  accentColor: '#10B981',
  bloom: { intensity: 1.2, radius: 0.6, threshold: 0.4 },
  uiAccent: '#10B981',
  isNight: true,
};

export const LIGHT_THEME: Theme = {
  id: 'light',
  name: 'Light',
  emoji: '☀️',
  description: 'Bright daytime city under warm sunlight',
  sky: '#D6E8F5',
  fog: '#C8DFF0',
  fogNear: 100,
  fogFar: 320,
  ambientColor: '#B0CCE0',
  ambientIntensity: 1.0,
  sunColor: '#FFF5D6',
  sunIntensity: 2.0,
  sunPosition: [100, 150, 80],
  groundColor: '#C8D8C8',
  roadColor: '#B0C0B0',
  buildingTint: '#4A90D9',
  buildingTintStrength: 0.06,
  roofColor: '#8BAABB',
  windowMultiplier: 0.4,
  accentColor: '#1D6FA4',
  bloom: { intensity: 0.3, radius: 0.3, threshold: 0.85 },
  uiAccent: '#1D6FA4',
  isNight: false,
};

export const THEMES = [DARK_THEME, LIGHT_THEME];

export const DEFAULT_THEME = DARK_THEME;

export function getThemeById(id: string): Theme {
  return id === 'light' ? LIGHT_THEME : DARK_THEME;
}
