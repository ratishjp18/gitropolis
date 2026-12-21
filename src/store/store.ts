import { create } from 'zustand';
import type { GitHubProfile, CityLayout, BuildingData, Theme, AppView, AppError } from '../types';
import { fetchProfile } from '../lib/github';
import { generateCity } from '../lib/cityGenerator';
import { DEFAULT_THEME } from '../lib/themes';

interface CityStore {
  // Data
  username: string;
  profile: GitHubProfile | null;
  cityLayout: CityLayout | null;

  // View
  view: AppView;
  loadingProgress: number;
  loadingMessage: string;
  error: AppError | null;

  // Interaction
  selectedBuilding: BuildingData | null;
  hoveredBuilding: BuildingData | null;
  searchQuery: string;
  cameraTarget: [number, number, number] | null;

  // Settings
  theme: Theme;
  showStats: boolean;
  showUI: boolean;

  // Actions
  loadProfile: (username: string) => Promise<void>;
  setTheme: (theme: Theme) => void;
  selectBuilding: (b: BuildingData | null) => void;
  hoverBuilding: (b: BuildingData | null) => void;
  setSearchQuery: (q: string) => void;
  setCameraTarget: (pos: [number, number, number] | null) => void;
  setView: (v: AppView) => void;
  toggleStats: () => void;
  toggleUI: () => void;
  clearError: () => void;
}

export const useCityStore = create<CityStore>((set, get) => ({
  username: '',
  profile: null,
  cityLayout: null,
  view: 'landing',
  loadingProgress: 0,
  loadingMessage: '',
  error: null,
  selectedBuilding: null,
  hoveredBuilding: null,
  searchQuery: '',
  cameraTarget: null,
  theme: DEFAULT_THEME,
  showStats: true,
  showUI: true,

  loadProfile: async (username) => {
    set({ view: 'loading', loadingProgress: 0, loadingMessage: 'Contacting GitHub...', error: null, username });
    try {
      const token = import.meta.env.VITE_GITHUB_TOKEN;
      set({ loadingProgress: 20, loadingMessage: 'Fetching profile data...' });
      const profile = await fetchProfile(username, token);

      set({ loadingProgress: 55, loadingMessage: `Found ${profile.repos.length} repositories...` });
      await new Promise(r => setTimeout(r, 300));

      set({ loadingProgress: 70, loadingMessage: 'Generating city layout...' });
      await new Promise(r => setTimeout(r, 200));

      const cityLayout = generateCity(profile.repos, username);

      set({ loadingProgress: 90, loadingMessage: 'Rendering city...' });
      await new Promise(r => setTimeout(r, 400));

      set({ profile, cityLayout, loadingProgress: 100, loadingMessage: 'Welcome to your city!', view: 'city' });

      // Update URL for sharing
      const url = new URL(window.location.href);
      url.searchParams.set('user', username);
      window.history.replaceState({}, '', url.toString());
    } catch (e) {
      const error = (e && typeof e === 'object' && 'code' in e)
        ? (e as AppError)
        : { code: 'UNKNOWN' as const, message: String(e) };
      set({ error, view: 'landing', loadingProgress: 0 });
    }
  },

  setTheme: (theme) => set({ theme }),
  selectBuilding: (selectedBuilding) => set({ selectedBuilding }),
  hoverBuilding: (hoveredBuilding) => set({ hoveredBuilding }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setCameraTarget: (cameraTarget) => set({ cameraTarget }),
  setView: (view) => set({ view }),
  toggleStats: () => set(s => ({ showStats: !s.showStats })),
  toggleUI: () => set(s => ({ showUI: !s.showUI })),
  clearError: () => set({ error: null }),
}));

// Read username from URL on startup
export function initFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const user = params.get('user');
  if (user) {
    useCityStore.getState().loadProfile(user);
  }
}
