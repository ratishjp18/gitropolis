// ─── GitHub API ──────────────────────────────────────────────────────────────

export interface GitHubUser {
  login: string;
  name: string | null;
  avatar_url: string;
  bio: string | null;
  location: string | null;
  company: string | null;
  blog: string | null;
  twitter_username: string | null;
  public_repos: number;
  public_gists: number;
  followers: number;
  following: number;
  created_at: string;
  updated_at: string;
  html_url: string;
}
export interface GitHubRepo {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  watchers_count: number;
  open_issues_count: number;
  size: number; // kilobytes
  pushed_at: string;
  created_at: string;
  archived: boolean;
  fork: boolean;
  topics: string[];
  html_url: string;
  default_branch: string;
  visibility: string;
  commitCount?: number;
  branchCount?: number;
}

export interface GitHubProfile {
  user: GitHubUser;
  repos: GitHubRepo[];
}

// ─── City Layout ─────────────────────────────────────────────────────────────

export type RoofType = 'flat' | 'stepped' | 'pointed' | 'dome' | 'modern' | 'industrial';

export interface LanguageStyle {
  baseColor: string;
  metalness: number;
  roughness: number;
  roofVariants: RoofType[];
  windowColor: string;
  accentColor: string;
  label: string;
}

export interface BuildingData {
  id: string;
  repo: GitHubRepo;
  position: [number, number, number];
  gridPos: [number, number];
  width: number;
  depth: number;
  height: number;
  baseColor: string;
  windowBrightness: number;
  windowColor: string;
  roofType: RoofType;
  isLandmark: boolean;
  style: LanguageStyle;
  districtIndex: number;
}

export interface TreeData {
  id: string;
  position: [number, number, number];
  scale: number;
  variant: 0 | 1 | 2;
}

export interface StreetlightData {
  id: string;
  position: [number, number, number];
}

export interface VehicleData {
  id: string;
  startPosition: [number, number, number];
  direction: [number, number, number];
  speed: number;
  color: string;
  length: number;
  type: 'car' | 'bike' | 'bus';
  /** Positions along the travel axis where intersections (and signals) exist */
  intersections: number[];
  /** True = E-W road (phase 0 = green first); false = N-S road (phase 0.5 = starts red) */
  isEWRoad: boolean;
  /** Start of road loop along travel axis (city edge) */
  roadStart: number;
  /** End of road loop along travel axis (opposite city edge) */
  roadEnd: number;
}

export interface TrafficSignalData {
  id: string;
  position: [number, number, number];
  /** Y-axis rotation so signal faces approaching traffic */
  rotation: number;
  /** 0 = EW road (green first), 0.5 = NS road (starts red) */
  phaseOffset: number;
}

export interface CityBounds {
  minX: number; maxX: number;
  minZ: number; maxZ: number;
  centerX: number; centerZ: number;
  radius: number;
  gridMinX: number; gridMaxX: number;
  gridMinZ: number; gridMaxZ: number;
  /** Unique grid X coords that have at least one building */
  occupiedX: number[];
  /** Unique grid Z coords that have at least one building */
  occupiedZ: number[];
}

export interface CityLayout {
  buildings: BuildingData[];
  trees: TreeData[];
  streetlights: StreetlightData[];
  trafficSignals: TrafficSignalData[];
  vehicles: VehicleData[];
  bounds: CityBounds;
  stats: {
    totalBuildings: number;
    hiddenRepos: number;
    dominantLanguage: string;
    totalStars: number;
    totalForks: number;
    totalCommits: number;
    languageBreakdown: Array<{ language: string; count: number; color: string }>;
  };
}

// ─── Themes ──────────────────────────────────────────────────────────────────

export interface ThemeBloom {
  intensity: number;
  radius: number;
  threshold: number;
}

export interface Theme {
  id: string;
  name: string;
  emoji: string;
  description: string;
  sky: string;
  fog: string;
  fogNear: number;
  fogFar: number;
  ambientColor: string;
  ambientIntensity: number;
  sunColor: string;
  sunIntensity: number;
  sunPosition: [number, number, number];
  groundColor: string;
  roadColor: string;
  buildingTint: string;
  buildingTintStrength: number;
  roofColor: string;
  windowMultiplier: number;
  accentColor: string;
  bloom: ThemeBloom;
  uiAccent: string;
  isNight: boolean;
}

// ─── App State ───────────────────────────────────────────────────────────────

export type AppView = 'landing' | 'loading' | 'city';
export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface AppError {
  code: 'NOT_FOUND' | 'RATE_LIMIT' | 'NETWORK' | 'UNKNOWN';
  message: string;
}
