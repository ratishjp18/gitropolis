import { create } from 'zustand';
import type { GitHubProfile, CityLayout, BuildingData, Theme, AppView, AppError } from '../types';
import { fetchProfile, fetchCommitCounts, fetchBranchCounts } from '../lib/github';
import { generateCity } from '../lib/cityGenerator';
import { DEFAULT_THEME, DARK_THEME, LIGHT_THEME } from '../lib/themes';

export type CityViewMode = 'orbital' | 'street';
export type WeatherMode  = 'auto' | 'sunny' | 'cloudy' | 'rain' | 'storm' | 'snow' | 'fog' | 'sandstorm';

interface CityStore {
  username: string;
  profile: GitHubProfile | null;
  cityLayout: CityLayout | null;
  view: AppView;
  loadingProgress: number;
  loadingMessage: string;
  error: AppError | null;

  // Camera
  cameraTarget: [number, number, number] | null;    // fly-to with offset (building zoom)
  rawCameraTarget: [number, number, number] | null; // fly-to exact position (street restore)
  cameraPos: [number, number, number];
  cameraAngle: number;
  viewMode: CityViewMode;
  streetEntryPos: [number, number, number] | null;  // saved before entering street

  selectedBuilding: BuildingData | null;
  hoveredBuilding: BuildingData | null;
  searchQuery: string;
  highlightLanguage: string | null;
  cameraReset: boolean;
  theme: Theme;
  showStats: boolean;
  showUI: boolean;
  weather: WeatherMode;
  showTownHall: boolean;

  loadProfile: (username: string) => Promise<void>;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  selectBuilding: (b: BuildingData | null) => void;
  hoverBuilding: (b: BuildingData | null) => void;
  setSearchQuery: (q: string) => void;
  setHighlightLanguage: (lang: string | null) => void;
  triggerCameraReset: () => void;
  clearCameraReset: () => void;
  setCameraTarget: (pos: [number, number, number] | null) => void;
  setRawCameraTarget: (pos: [number, number, number] | null) => void;
  setCameraPos: (pos: [number, number, number]) => void;
  setCameraAngle: (a: number) => void;
  setViewMode: (m: CityViewMode) => void;
  setStreetEntryPos: (pos: [number, number, number] | null) => void;
  setView: (v: AppView) => void;
  toggleStats: () => void;
  toggleUI: () => void;
  clearError: () => void;
  setWeather: (w: WeatherMode) => void;
  setShowTownHall: (v: boolean) => void;
  // Zoom
  zoomDir: 'in' | 'out' | null;
  setZoomDir: (dir: 'in' | 'out' | null) => void;
  // Pan mode — left-click drag pans instead of rotating
  panMode: boolean;
  togglePanMode: () => void;
}

export const useCityStore = create<CityStore>((set, get) => ({
  username: '', profile: null, cityLayout: null,
  view: 'landing', loadingProgress: 0, loadingMessage: '', error: null,
  cameraTarget: null, rawCameraTarget: null,
  cameraPos: [60, 70, 80], cameraAngle: 0,
  viewMode: 'orbital', streetEntryPos: null,
  selectedBuilding: null, hoveredBuilding: null, searchQuery: '',
  highlightLanguage: null, cameraReset: false,
  theme: DEFAULT_THEME, showStats: true, showUI: true, weather: 'auto', showTownHall: false,

  loadProfile: async (username) => {
    // Clear any stale commit-count cache entries for this user so archetypes
    // always reflect the latest fetched data.
    try {
      Object.keys(localStorage)
        .filter(k => k.startsWith(`gitropolis:cc/${username.trim().toLowerCase()}/`))
        .forEach(k => localStorage.removeItem(k));
    } catch { /* ignore */ }

    set({ view: 'loading', loadingProgress: 0, loadingMessage: 'Contacting GitHub...', error: null, username });
    try {
      const token = import.meta.env.VITE_GITHUB_TOKEN;
      set({ loadingProgress: 20, loadingMessage: 'Fetching profile data...' });
      const profile = await fetchProfile(username, token);
      set({ loadingProgress: 55, loadingMessage: `Found ${profile.repos.length} repositories...` });
      await new Promise(r => setTimeout(r, 200));

      set({ loadingProgress: 62, loadingMessage: 'Counting commits per repository...' });
      const [commitMap, branchMap] = await Promise.all([
        fetchCommitCounts(profile.user.login, profile.repos.slice(0, 60), token),
        fetchBranchCounts(profile.user.login, profile.repos.slice(0, 60), token),
      ]);
      const repos = profile.repos.map(r => ({
        ...r,
        commitCount: commitMap.get(r.id) ?? 0,
        branchCount: branchMap.get(r.id),
      }));

      set({ loadingProgress: 78, loadingMessage: 'Generating city layout...' });
      await new Promise(r => setTimeout(r, 200));
      const cityLayout = generateCity(repos, username);
      set({ loadingProgress: 90, loadingMessage: 'Rendering city...' });
      await new Promise(r => setTimeout(r, 400));
      set({ profile, cityLayout, loadingProgress: 100, loadingMessage: 'Welcome to your city!', view: 'city' });
      const url = new URL(window.location.href);
      url.searchParams.set('user', username);
      window.history.replaceState({}, '', url.toString());
    } catch (e) {
      const error = (e && typeof e === 'object' && 'code' in e)
        ? (e as AppError) : { code: 'UNKNOWN' as const, message: String(e) };
      set({ error, view: 'landing', loadingProgress: 0 });
    }
  },

  setTheme: (theme) => set({ theme }),
  toggleTheme: () => set(s => ({ theme: s.theme.id === 'dark' ? LIGHT_THEME : DARK_THEME })),
  selectBuilding: (selectedBuilding) => set({ selectedBuilding }),
  hoverBuilding: (hoveredBuilding) => set({ hoveredBuilding }),
  setSearchQuery: (searchQuery) => {
    set({ searchQuery });
    if (searchQuery.length > 1) {
      const { cityLayout } = useCityStore.getState();
      const match = cityLayout?.buildings.find(b =>
        b.repo.name.toLowerCase().includes(searchQuery.toLowerCase())
      );
      if (match) {
        const [bx, , bz] = match.position;
        set({ cameraTarget: [bx, 0, bz] });   // FlyToController adds iso offset automatically
      }
    }
  },
  setHighlightLanguage: (highlightLanguage) => set({ highlightLanguage }),
  triggerCameraReset: () => set({ cameraReset: true }),
  clearCameraReset:   () => set({ cameraReset: false }),
  setCameraTarget: (cameraTarget) => set({ cameraTarget }),
  setRawCameraTarget: (rawCameraTarget) => set({ rawCameraTarget }),
  setCameraPos: (cameraPos) => set({ cameraPos }),
  setCameraAngle: (cameraAngle) => set({ cameraAngle }),
  setViewMode: (viewMode) => set({ viewMode }),
  setStreetEntryPos: (streetEntryPos) => set({ streetEntryPos }),
  setView: (view) => set({ view }),
  toggleStats: () => set(s => ({ showStats: !s.showStats })),
  toggleUI: () => set(s => ({ showUI: !s.showUI })),
  clearError: () => set({ error: null }),
  setWeather: (weather) => set({ weather }),
  setShowTownHall: (showTownHall) => set({ showTownHall }),
  zoomDir: null,
  setZoomDir: (zoomDir) => set({ zoomDir }),
  panMode: false,
  togglePanMode: () => set(s => ({ panMode: !s.panMode })),
}));

// Module-level flag — persists across React Strict Mode double-mounts
let _initDone = false;

export function initFromUrl() {
  if (_initDone) return;
  _initDone = true;
  const params = new URLSearchParams(window.location.search);
  const user   = params.get('user');
  if (user) useCityStore.getState().loadProfile(user);
}
