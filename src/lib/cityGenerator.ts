import type { GitHubRepo, BuildingData, TreeData, StreetlightData, VehicleData, CityLayout, LanguageStyle, RoofType, TrafficSignalData } from '../types';
import { createRng, hashString, randPick, randFloat, randInt } from './seededRandom';

// ─── Constants ────────────────────────────────────────────────────────────────

const CELL_SIZE = 15;
const MAX_BUILDINGS = 60; // cap keeps frame budget under control on large profiles

// ─── Language Styles ─────────────────────────────────────────────────────────

const LANGUAGE_STYLES: Record<string, LanguageStyle> = {
  // baseColor  = GitHub colour × 0.62  (surface material, looks like real building)
  // accentColor = GitHub official colour (highlights, window glow)
  JavaScript:  { baseColor: '#967D1A', metalness: 0.3,  roughness: 0.65, roofVariants: ['pointed','modern'],    windowColor: '#FFF8C0', accentColor: '#f1e05a', label: 'JS Tower'       },
  TypeScript:  { baseColor: '#1D4A7C', metalness: 0.70, roughness: 0.28, roofVariants: ['modern','flat'],       windowColor: '#B8D8FF', accentColor: '#3178c6', label: 'TS Spire'       },
  Python:      { baseColor: '#1F426A', metalness: 0.1,  roughness: 0.80, roofVariants: ['dome','stepped'],      windowColor: '#C0D8F0', accentColor: '#3572A5', label: 'Pythonic Hall'  },
  Rust:        { baseColor: '#896252', metalness: 0.75, roughness: 0.42, roofVariants: ['industrial','flat'],   windowColor: '#FFD8B8', accentColor: '#dea584', label: 'Iron Forge'     },
  Go:          { baseColor: '#006882', metalness: 0.50, roughness: 0.50, roofVariants: ['flat','stepped'],      windowColor: '#A0F0FF', accentColor: '#00ADD8', label: 'Go Tower'       },
  Ruby:        { baseColor: '#43090A', metalness: 0.20, roughness: 0.75, roofVariants: ['dome','pointed'],      windowColor: '#FFC0C0', accentColor: '#701516', label: 'Ruby Palace'    },
  Java:        { baseColor: '#6A440F', metalness: 0.40, roughness: 0.55, roofVariants: ['flat','stepped'],      windowColor: '#FFE0B0', accentColor: '#b07219', label: 'Enterprise HQ'  },
  'C++':       { baseColor: '#972D4B', metalness: 0.60, roughness: 0.42, roofVariants: ['industrial','flat'],   windowColor: '#FFB0C8', accentColor: '#f34b7d', label: 'Monolith'       },
  C:           { baseColor: '#333333', metalness: 0.50, roughness: 0.55, roofVariants: ['flat','industrial'],   windowColor: '#CCCCCC', accentColor: '#555555', label: 'C Block'        },
  'C#':        { baseColor: '#0E5000', metalness: 0.55, roughness: 0.45, roofVariants: ['modern','stepped'],    windowColor: '#B0FFB0', accentColor: '#178600', label: '.NET Spire'     },
  Swift:       { baseColor: '#903122', metalness: 0.80, roughness: 0.22, roofVariants: ['modern','flat'],       windowColor: '#FFD0C0', accentColor: '#F05138', label: 'Swift Pavilion' },
  Kotlin:      { baseColor: '#654A99', metalness: 0.60, roughness: 0.32, roofVariants: ['pointed','modern'],    windowColor: '#E0C8FF', accentColor: '#A97BFF', label: 'Kotlin Needle'  },
  PHP:         { baseColor: '#2F3859', metalness: 0.15, roughness: 0.88, roofVariants: ['flat','stepped'],      windowColor: '#C0C8FF', accentColor: '#4F5D95', label: 'PHP Block'      },
  HTML:        { baseColor: '#882E17', metalness: 0.20, roughness: 0.72, roofVariants: ['dome','pointed'],      windowColor: '#FFD0B8', accentColor: '#e34c26', label: 'Web Hall'       },
  CSS:         { baseColor: '#34254A', metalness: 0.40, roughness: 0.52, roofVariants: ['modern','dome'],       windowColor: '#D0C0FF', accentColor: '#563d7c', label: 'Style Tower'    },
  Shell:       { baseColor: '#528631', metalness: 0.30, roughness: 0.70, roofVariants: ['flat','industrial'],   windowColor: '#C0FF90', accentColor: '#89e051', label: 'Terminal Block'  },
  Dart:        { baseColor: '#006C67', metalness: 0.60, roughness: 0.42, roofVariants: ['modern','pointed'],    windowColor: '#A0F0EC', accentColor: '#00B4AB', label: 'Flutter Tower'  },
  Scala:       { baseColor: '#741B26', metalness: 0.40, roughness: 0.52, roofVariants: ['stepped','dome'],      windowColor: '#FFB0B8', accentColor: '#c22d40', label: 'Scala Hub'      },
  Haskell:     { baseColor: '#383050', metalness: 0.30, roughness: 0.62, roofVariants: ['dome','pointed'],      windowColor: '#C8C0FF', accentColor: '#5e5086', label: 'Lambda Spire'   },
  Elixir:      { baseColor: '#422C4C', metalness: 0.40, roughness: 0.52, roofVariants: ['pointed','modern'],    windowColor: '#D8B0FF', accentColor: '#6e4a7e', label: 'Phoenix Tower'  },
  Vue:         { baseColor: '#276E4F', metalness: 0.30, roughness: 0.52, roofVariants: ['modern','flat'],       windowColor: '#A0FFD0', accentColor: '#41b883', label: 'Vue Block'      },
  default:     { baseColor: '#3A4A4C', metalness: 0.20, roughness: 0.80, roofVariants: ['flat','stepped'],      windowColor: '#D0D8D8', accentColor: '#607880', label: 'Mixed Use'      },
};

export const LANGUAGE_COLORS: Record<string, string> = Object.fromEntries(
  Object.entries(LANGUAGE_STYLES).map(([k, v]) => [k, v.accentColor])
);

// ─── Roof type — assigned by criteria, never random ──────────────────────────
//
// Priority order (highest wins):
//  1. Archived repo          → stepped   (heritage, no longer active)
//  2. Very large codebase    → industrial (50 MB+ = heavy machinery)
//  3. High commit count      → modern    (200+ commits = polished project)
//  4. Primary language       → see table below
//  5. Old repo (3+ years)    → stepped   (classic / legacy)
//  6. Fallback               → flat

const LANG_ROOF: Record<string, RoofType> = {
  // Modern & typed → sleek contemporary
  TypeScript: 'modern',  Swift: 'modern',  Kotlin: 'modern',  Go: 'modern',  Dart: 'modern',
  // Systems / low-level → utilitarian industrial
  C: 'industrial',  'C++': 'industrial',  Rust: 'industrial',  Shell: 'industrial',  Assembly: 'industrial',
  // Academic / scientific → dome (think universities, observatories)
  Python: 'dome',  Haskell: 'dome',  Scala: 'dome',  Elixir: 'dome',  Erlang: 'dome',  Julia: 'dome',
  // Ornate / creative → pointed spire
  Ruby: 'pointed',  HTML: 'pointed',  CSS: 'pointed',  SCSS: 'pointed',  Sass: 'pointed',
  // Minimalist web → flat rooftop
  JavaScript: 'flat',  Vue: 'flat',  Svelte: 'flat',
  // Traditional enterprise → stepped
  Java: 'stepped',  'C#': 'stepped',  PHP: 'stepped',  Kotlin2: 'stepped',
};

function assignRoofType(repo: GitHubRepo): RoofType {
  if (repo.archived) return 'stepped';

  const sizeKB   = repo.size;
  const commits  = repo.commitCount ?? 0;
  const ageInDays = (Date.now() - new Date(repo.created_at).getTime()) / 86_400_000;

  if (sizeKB  > 50_000) return 'industrial';   // 50 MB+ — heavy codebase
  if (commits >= 200)   return 'modern';        // highly active — polished tower
  if (repo.language && LANG_ROOF[repo.language]) return LANG_ROOF[repo.language];
  if (ageInDays > 1095) return 'stepped';       // 3+ years old — classic stepped
  if (commits >= 30)    return 'flat';           // decent activity — clean flat top
  return 'pointed';                              // default — slight ornate spire
}

function getStyle(language: string | null): LanguageStyle {
  return LANGUAGE_STYLES[language ?? ''] ?? LANGUAGE_STYLES.default;
}

// ─── Scoring ──────────────────────────────────────────────────────────────────

function recencyScore(pushedAt: string): number {
  const days = (Date.now() - new Date(pushedAt).getTime()) / 86_400_000;
  if (days < 7)   return 3;
  if (days < 30)  return 2;
  if (days < 90)  return 1;
  if (days < 365) return 0.5;
  return 0;
}

function prominenceScore(r: GitHubRepo): number {
  return Math.log(r.stargazers_count + 1) * 3
       + Math.log(r.forks_count + 1) * 2
       + recencyScore(r.pushed_at)
       + Math.log(r.watchers_count + 1);
}

function windowBrightness(r: GitHubRepo): number {
  if (r.archived) return 0.05;
  const days = (Date.now() - new Date(r.pushed_at).getTime()) / 86_400_000;
  if (days < 7)   return 0.95;
  if (days < 30)  return 0.82;
  if (days < 90)  return 0.65;
  if (days < 180) return 0.42;
  if (days < 365) return 0.25;
  return 0.10;
}

// ─── Spiral Coordinates ──────────────────────────────────────────────────────

function* spiralCoords(): Generator<[number, number]> {
  yield [0, 0];
  for (let layer = 1; layer < 60; layer++) {
    const side = layer * 2 + 1;
    const x0 = -layer, z0 = -layer;
    const s1 = side - 1;
    for (let i = 0; i < s1; i++) yield [x0 + i,      z0        ];
    for (let i = 0; i < s1; i++) yield [x0 + s1,     z0 + i    ];
    for (let i = 0; i < s1; i++) yield [x0 + s1 - i, z0 + s1   ];
    for (let i = 0; i < s1; i++) yield [x0,           z0 + s1-i ];
  }
}

// ─── City Generator ───────────────────────────────────────────────────────────

export function generateCity(repos: GitHubRepo[], username: string): CityLayout {
  const rng = createRng(hashString(username));

  // 1. Sort by language groups then by prominence within each group
  const groups = new Map<string, GitHubRepo[]>();
  for (const r of repos) {
    const lang = r.language ?? 'Other';
    if (!groups.has(lang)) groups.set(lang, []);
    groups.get(lang)!.push(r);
  }
  for (const g of groups.values()) g.sort((a, b) => prominenceScore(b) - prominenceScore(a));
  const sortedGroups = [...groups.entries()].sort((a, b) => b[1].length - a[1].length);

  const orderedRepos: GitHubRepo[] = [];
  for (const [, g] of sortedGroups) orderedRepos.push(...g);
  const active = orderedRepos.slice(0, MAX_BUILDINGS);
  const hiddenCount = Math.max(0, orderedRepos.length - MAX_BUILDINGS);

  // Move the largest repo (by size in KB) to index 0 so it sits at the
  // city centre and receives the landmark crown.
  const largestIdx = active.reduce(
    (bestIdx, r, i) => r.size > active[bestIdx].size ? i : bestIdx, 0
  );
  if (largestIdx !== 0) {
    const [largest] = active.splice(largestIdx, 1);
    active.unshift(largest);
  }

  // 2. Build spiral positions — landmark at (0,0), ring-1 reserved for Town Hall plaza
  //    Ring-1 = the 8 cells immediately adjacent to centre. Buildings skip them so
  //    no repository building can be closer than 2 cells (~30 units) from the landmark.
  const RING1 = new Set(['1,0','-1,0','0,1','0,-1','1,1','1,-1','-1,1','-1,-1']);
  const spiral   = spiralCoords();
  const positions: [number, number][] = [];
  for (const [gx, gz] of spiral) {
    if (positions.length === 0) {
      positions.push([gx, gz]);    // first = (0,0) = landmark
      continue;
    }
    if (RING1.has(`${gx},${gz}`)) continue;  // reserved → skip
    positions.push([gx, gz]);
    if (positions.length >= active.length) break;
  }

  // 3. District index per language
  const districtMap = new Map<string, number>();
  sortedGroups.forEach(([lang], i) => districtMap.set(lang, i));

  // 4. Create buildings
  const occupiedSet = new Set<string>();
  // Also pre-mark ring-1 as occupied so trees / streetlights can't spawn there
  RING1.forEach(k => occupiedSet.add(k));
  const buildings: BuildingData[] = active.map((repo, i) => {
    const [gx, gz] = positions[i];
    occupiedSet.add(`${gx},${gz}`);
    const style = getStyle(repo.language);

    // ── Building size mapping ─────────────────────────────────────────────
    //
    // HEIGHT  → proxy for commit activity (no extra API calls needed):
    //   • Repo age      — older repo = more time to accumulate commits
    //   • Forks         — community forks drive merged PRs / commit volume
    //   • Open issues   — more issues = more active development cycles
    //   • Recency       — recently pushed = actively being committed to
    //
    // FOOTPRINT (width × depth) → repo size in KB only
    //   Bigger codebase = larger building plot

    const ageInDays  = (Date.now() - new Date(repo.created_at).getTime()) / 86_400_000;
    const daysSince  = (Date.now() - new Date(repo.pushed_at).getTime())  / 86_400_000;

    const ageH     = Math.log(Math.max(ageInDays, 1) + 1) * 1.5;   // 1 day→1.0  3yr→6.5
    const forkH    = Math.log(repo.forks_count + 1)       * 1.6;   // 0 forks→0  100→7.4
    const issueH   = Math.log(repo.open_issues_count + 1) * 0.9;   // activity signal
    const recency  = daysSince < 7   ? 3.5
                   : daysSince < 30  ? 2.5
                   : daysSince < 90  ? 1.5
                   : daysSince < 365 ? 0.8
                   : 0;
    // Size is the PRIMARY driver. Activity signals are secondary fine-tuning.
    // Height range: 1.5 (empty) → 32 (100 MB monorepo)
    // Width range:  3.0 (empty) → 10.5 (huge)
    //
    //   0 KB    → ~1.5    10 KB   → ~7
    //   100 KB  → ~13     1 MB    → ~19
    //   10 MB   → ~25     100 MB  → ~30

    const sizeSignal = Math.log(repo.size + 1);        // 0 → ~11.5 for 100 MB
    const sizeH      = sizeSignal * 2.6;
    const activityH  = ageH * 0.25 + forkH * 0.25 + issueH * 0.15 + recency * 0.35;
    // Real commit count (fetched separately) adds direct height contribution
    const commitH    = Math.log((repo.commitCount ?? 0) + 1) * 2.2;

    const height = Math.min(Math.max(1.5 + sizeH + activityH + commitH, 1.5), 32);
    const width  = Math.min(Math.max(3.0 + sizeSignal * 0.72, 3.0), 10.5);
    const depth  = Math.min(Math.max(3.0 + sizeSignal * 0.60, 3.0), 9.0);
    // Roof: assigned by criteria (language + state + size + commits)
    const roofType = assignRoofType(repo);
    const lang = repo.language ?? 'Other';

    return {
      id: `b-${repo.id}`,
      repo,
      position: [gx * CELL_SIZE, 0, gz * CELL_SIZE],
      gridPos: [gx, gz],
      width, depth, height,
      baseColor: style.baseColor,
      // Landmark (city centre) always has at least 60% window brightness — it's the flagship
      windowBrightness: i === 0 ? Math.max(windowBrightness(repo), 0.60) : windowBrightness(repo),
      windowColor: style.windowColor,
      roofType,
      isLandmark: i === 0,
      style,
      districtIndex: districtMap.get(lang) ?? 0,
    };
  });

  // 5. Streetlights (placeholder — placed after roads in section 6)
  const trees: TreeData[] = []; // filled in section 7.5 after road positions are known

  // 6. Streetlights — placed on sidewalks alongside actual roads at regular intervals
  const streetlights: StreetlightData[] = [];
  const SL_INTERVAL   = CELL_SIZE * 0.8;  // one lamp every ~12 units
  const SL_ROAD_HALF  = 2.2;              // half road width
  const SL_CURB_W     = 0.28;
  const SL_WALK_W     = 1.6;
  const SL_SIDE_DIST  = SL_ROAD_HALF + SL_CURB_W + SL_WALK_W * 0.6; // lamp on sidewalk
  const usedLampPos   = new Set<string>();

  // Along N-S roads: lamps on left and right sidewalks, spaced at SL_INTERVAL
  // We compute actual road extents from occupied grid:
  const accX = new Set(buildings.map(b => b.gridPos[0]));
  const accZ = new Set(buildings.map(b => b.gridPos[1]));
  const slGridMinX = Math.min(...[...accX]) - 1;
  const slGridMaxX = Math.max(...[...accX]) + 1;
  const slGridMinZ = Math.min(...[...accZ]) - 1;
  const slGridMaxZ = Math.max(...[...accZ]) + 1;

  for (let gx = slGridMinX; gx < slGridMaxX; gx++) {
    if (!accX.has(gx) && !accX.has(gx + 1)) continue; // skip non-roads
    const rx = (gx + 0.5) * CELL_SIZE;
    for (const side of [-1, 1]) {
      const lx = rx + side * SL_SIDE_DIST;
      for (let gz = slGridMinZ; gz <= slGridMaxZ; gz++) {
        const lz = gz * CELL_SIZE;
        const key = `${lx.toFixed(1)},${lz.toFixed(1)}`;
        if (usedLampPos.has(key)) continue;
        usedLampPos.add(key);
        streetlights.push({
          id: `sl-ns-${gx}-${side}-${gz}`,
          position: [lx + randFloat(rng, -0.3, 0.3), 0, lz + randFloat(rng, -0.3, 0.3)],
        });
      }
    }
  }

  // Along E-W roads: lamps on top and bottom sidewalks
  for (let gz = slGridMinZ; gz < slGridMaxZ; gz++) {
    if (!accZ.has(gz) && !accZ.has(gz + 1)) continue;
    const rz = (gz + 0.5) * CELL_SIZE;
    for (const side of [-1, 1]) {
      const lz = rz + side * SL_SIDE_DIST;
      for (let gx = slGridMinX; gx <= slGridMaxX; gx++) {
        const lx = gx * CELL_SIZE;
        const key = `${lx.toFixed(1)},${lz.toFixed(1)}`;
        if (usedLampPos.has(key)) continue;
        usedLampPos.add(key);
        streetlights.push({
          id: `sl-ew-${gz}-${side}-${gx}`,
          position: [lx + randFloat(rng, -0.3, 0.3), 0, lz + randFloat(rng, -0.3, 0.3)],
        });
      }
    }
  }

  // 7. Vehicles — placed on actual road positions, with traffic signals
  // (compute grid range here, used again in section 9 for bounds)
  const gridMinX = Math.min(...buildings.map(b => b.gridPos[0])) - 1;
  const gridMaxX = Math.max(...buildings.map(b => b.gridPos[0])) + 1;
  const gridMinZ = Math.min(...buildings.map(b => b.gridPos[1])) - 1;
  const gridMaxZ = Math.max(...buildings.map(b => b.gridPos[1])) + 1;

  // Occupied grid coordinates — EXCLUDE the landmark (0,0) so that:
  //   · No road forms at x/z = ±7.5 (adjacent to the reserved central plot)
  //   · No trees, streetlights or vehicles spawn in the Town Hall plaza zone
  const roadBuildings = buildings.filter(b => !b.isLandmark);
  const occupiedX = [...new Set(roadBuildings.map(b => b.gridPos[0]))].sort((a, b) => a - b);
  const occupiedZ = [...new Set(roadBuildings.map(b => b.gridPos[1]))].sort((a, b) => a - b);
  const occXSet   = new Set(occupiedX);
  const occZSet   = new Set(occupiedZ);

  const hRoadPositions: number[] = [];
  for (let gx = gridMinX; gx < gridMaxX; gx++) {
    if (occXSet.has(gx) || occXSet.has(gx + 1))
      hRoadPositions.push((gx + 0.5) * CELL_SIZE);
  }

  const vRoadPositions: number[] = [];
  for (let gz = gridMinZ; gz < gridMaxZ; gz++) {
    if (occZSet.has(gz) || occZSet.has(gz + 1))
      vRoadPositions.push((gz + 0.5) * CELL_SIZE);
  }

  const roadExtent = Math.max(
    hRoadPositions.length > 0 ? Math.max(...hRoadPositions.map(Math.abs)) : CELL_SIZE,
    vRoadPositions.length > 0 ? Math.max(...vRoadPositions.map(Math.abs)) : CELL_SIZE,
  ) + CELL_SIZE * 2.5;

  const carColors  = ['#D8C8A0','#A04020','#204880','#E8E0D0','#4A7020','#602080','#B84820','#808080'];
  const bikeColors = ['#FF5050','#50D080','#FFD040','#5080FF','#FF8030'];
  const busColors  = ['#FFD700','#C03010','#1050C0','#E8E8E8'];

  // Road bounds — vehicles stay within this, never going outside the floating island
  const EW_PAD = CELL_SIZE * 0.5; // small pad past outermost road
  const ewStart = hRoadPositions.length > 0 ? Math.min(...hRoadPositions) - EW_PAD : -roadExtent;
  const ewEnd   = hRoadPositions.length > 0 ? Math.max(...hRoadPositions) + EW_PAD : roadExtent;
  const nsStart = vRoadPositions.length > 0 ? Math.min(...vRoadPositions) - EW_PAD : -roadExtent;
  const nsEnd   = vRoadPositions.length > 0 ? Math.max(...vRoadPositions) + EW_PAD : roadExtent;
  const ewLen   = ewEnd - ewStart;
  const nsLen   = nsEnd - nsStart;

  const vehicles: VehicleData[] = [];

  // E-W roads — vehicles travel in +X, confined within [ewStart, ewEnd]
  for (const rz of vRoadPositions) {
    const nCars = randInt(rng, 1, 2);
    for (let i = 0; i < nCars; i++) {
      vehicles.push({
        id: `car-ew-${rz.toFixed(0)}-${i}`,
        startPosition: [ewStart + randFloat(rng, 0, ewLen), 0.02, rz + 0.85],
        direction: [1, 0, 0],
        speed: randFloat(rng, 0.18, 0.32),
        color: randPick(rng, carColors),
        length: randFloat(rng, 1.0, 1.65),
        type: 'car',
        intersections: [...hRoadPositions],
        isEWRoad: true, roadStart: ewStart, roadEnd: ewEnd,
      });
    }
    if (rng() > 0.52) {
      vehicles.push({
        id: `bike-ew-${rz.toFixed(0)}`,
        startPosition: [ewStart + randFloat(rng, 0, ewLen), 0.02, rz + 1.55],
        direction: [1, 0, 0],
        speed: randFloat(rng, 0.38, 0.65),
        color: randPick(rng, bikeColors),
        length: 0.6, type: 'bike',
        intersections: [...hRoadPositions],
        isEWRoad: true, roadStart: ewStart, roadEnd: ewEnd,
      });
    }
    if (vRoadPositions.indexOf(rz) % 2 === 0 && rng() > 0.45) {
      vehicles.push({
        id: `bus-ew-${rz.toFixed(0)}`,
        startPosition: [ewStart + randFloat(rng, 0, ewLen * 0.7), 0.02, rz - 0.45],
        direction: [1, 0, 0],
        speed: randFloat(rng, 0.09, 0.14),
        color: randPick(rng, busColors),
        length: randFloat(rng, 3.0, 3.4), type: 'bus',
        intersections: [...hRoadPositions],
        isEWRoad: true, roadStart: ewStart, roadEnd: ewEnd,
      });
    }
  }

  // N-S roads — vehicles travel in +Z, confined within [nsStart, nsEnd]
  for (const rx of hRoadPositions) {
    const nCars = randInt(rng, 1, 2);
    for (let i = 0; i < nCars; i++) {
      vehicles.push({
        id: `car-ns-${rx.toFixed(0)}-${i}`,
        startPosition: [rx - 0.85, 0.02, nsStart + randFloat(rng, 0, nsLen)],
        direction: [0, 0, 1],
        speed: randFloat(rng, 0.18, 0.32),
        color: randPick(rng, carColors),
        length: randFloat(rng, 1.0, 1.65), type: 'car',
        intersections: [...vRoadPositions],
        isEWRoad: false, roadStart: nsStart, roadEnd: nsEnd,
      });
    }
    if (rng() > 0.52) {
      vehicles.push({
        id: `bike-ns-${rx.toFixed(0)}`,
        startPosition: [rx - 1.55, 0.02, nsStart + randFloat(rng, 0, nsLen)],
        direction: [0, 0, 1],
        speed: randFloat(rng, 0.38, 0.65),
        color: randPick(rng, bikeColors),
        length: 0.6, type: 'bike',
        intersections: [...vRoadPositions],
        isEWRoad: false, roadStart: nsStart, roadEnd: nsEnd,
      });
    }
    if (hRoadPositions.indexOf(rx) % 2 === 0 && rng() > 0.45) {
      vehicles.push({
        id: `bus-ns-${rx.toFixed(0)}`,
        startPosition: [rx + 0.45, 0.02, nsStart + randFloat(rng, 0, nsLen * 0.7)],
        direction: [0, 0, 1],
        speed: randFloat(rng, 0.09, 0.14),
        color: randPick(rng, busColors),
        length: randFloat(rng, 3.0, 3.4), type: 'bus',
        intersections: [...vRoadPositions],
        isEWRoad: false, roadStart: nsStart, roadEnd: nsEnd,
      });
    }
  }

  // Traffic signals — only at every other intersection to avoid clutter
  const trafficSignals: TrafficSignalData[] = [];
  const SIG_OFFSET = 3.1;
  hRoadPositions.forEach((rx, hi) => {
    vRoadPositions.forEach((rz, vi) => {
      if ((hi + vi) % 2 !== 0) return;   // skip alternate intersections
      trafficSignals.push({
        id: `sig-ew-${rx.toFixed(0)}-${rz.toFixed(0)}`,
        position: [rx - SIG_OFFSET, 0, rz + SIG_OFFSET],
        rotation: 0, phaseOffset: 0,
      });
      trafficSignals.push({
        id: `sig-ns-${rx.toFixed(0)}-${rz.toFixed(0)}`,
        position: [rx + SIG_OFFSET, 0, rz - SIG_OFFSET],
        rotation: -Math.PI / 2, phaseOffset: 0.5,
      });
    });
  });

  // 7.5 Trees — placed on sidewalks but NOT inside or at the entrance of buildings
  const ROAD_HALF_T    = 2.2;
  const WALK_W_T       = 1.6;
  const CURB_W_T       = 0.28;
  const sidewalkCentre = ROAD_HALF_T + CURB_W_T + WALK_W_T / 2; // ~4.08 from road centre
  const usedTreePos    = new Set<string>();

  // Build a quick-lookup of building footprints (with generous margin for wide archetypes)
  // Use CELL_SIZE * 0.6 radius — covers even brutalist buildings (1.9× width factor)
  const TREE_EXCL_SQ = (CELL_SIZE * 0.62) ** 2;
  const isTooCloseToBuilding = (tx: number, tz: number) =>
    buildings.some(b => {
      const dx = tx - b.position[0];
      const dz = tz - b.position[2];
      return dx * dx + dz * dz < TREE_EXCL_SQ;
    });

  for (const rx of hRoadPositions) {
    for (const side of [-1, 1]) {
      const tx = rx + side * sidewalkCentre;
      for (let tz = gridMinZ * CELL_SIZE; tz <= gridMaxZ * CELL_SIZE; tz += CELL_SIZE) {
        if (isTooCloseToBuilding(tx, tz)) continue;
        const key = `${tx.toFixed(0)},${tz.toFixed(0)}`;
        if (usedTreePos.has(key)) continue;
        if (rng() > 0.55) continue;
        usedTreePos.add(key);
        trees.push({
          id: `t-ns-${rx.toFixed(0)}-${side}-${tz.toFixed(0)}`,
          position: [tx + randFloat(rng, -0.4, 0.4), 0, tz + randFloat(rng, -0.8, 0.8)],
          scale: randFloat(rng, 0.65, 1.2),
          variant: randInt(rng, 0, 2) as 0|1|2,
        });
      }
    }
  }
  for (const rz of vRoadPositions) {
    for (const side of [-1, 1]) {
      const tz = rz + side * sidewalkCentre;
      for (let tx = gridMinX * CELL_SIZE; tx <= gridMaxX * CELL_SIZE; tx += CELL_SIZE) {
        if (isTooCloseToBuilding(tx, tz)) continue;
        const key = `${tx.toFixed(0)},${tz.toFixed(0)}`;
        if (usedTreePos.has(key)) continue;
        if (rng() > 0.55) continue;
        usedTreePos.add(key);
        trees.push({
          id: `t-ew-${tx.toFixed(0)}-${rz.toFixed(0)}-${side}`,
          position: [tx + randFloat(rng, -0.8, 0.8), 0, tz + randFloat(rng, -0.4, 0.4)],
          scale: randFloat(rng, 0.65, 1.2),
          variant: randInt(rng, 0, 2) as 0|1|2,
        });
      }
    }
  }

  // 8. Stats
  const totalStars = repos.reduce((s, r) => s + r.stargazers_count, 0);
  const totalForks = repos.reduce((s, r) => s + r.forks_count, 0);
  const languageBreakdown = sortedGroups.slice(0, 8).map(([lang, g]) => ({
    language: lang,
    count: g.length,
    color: (LANGUAGE_STYLES[lang] ?? LANGUAGE_STYLES.default).accentColor,
  }));

  // 9. Bounds
  const xs = buildings.map(b => b.position[0]);
  const zs = buildings.map(b => b.position[2]);
  const minX = Math.min(...xs) - CELL_SIZE;
  const maxX = Math.max(...xs) + CELL_SIZE;
  const minZ = Math.min(...zs) - CELL_SIZE;
  const maxZ = Math.max(...zs) + CELL_SIZE;
  const radius = Math.max(maxX - minX, maxZ - minZ) / 2 + CELL_SIZE;

  return {
    buildings,
    trees,
    streetlights,
    trafficSignals,
    vehicles,
    bounds: { minX, maxX, minZ, maxZ, centerX: 0, centerZ: 0, radius, gridMinX, gridMaxX, gridMinZ, gridMaxZ, occupiedX, occupiedZ },
    stats: {
      totalBuildings: buildings.length,
      hiddenRepos: hiddenCount,
      dominantLanguage: sortedGroups[0]?.[0] ?? 'Unknown',
      totalStars,
      totalForks,
      totalCommits: buildings.reduce((s, b) => s + (b.repo.commitCount ?? 0), 0),
      languageBreakdown,
    },
  };
}

/** Create a demo city for the landing page (no real data needed). */
export function generateDemoCity(): CityLayout {
  const demoRepos: GitHubRepo[] = [
    'JavaScript','TypeScript','Python','Rust','Go','Ruby','Java','C++',
    'Swift','Kotlin','PHP','HTML','CSS','Shell','Dart','Scala',
  ].flatMap((lang, li) =>
    Array.from({ length: 4 + (li % 3) }, (_, i) => ({
      id: li * 10 + i,
      name: `${lang.toLowerCase()}-project-${i}`,
      full_name: `demo/${lang.toLowerCase()}-${i}`,
      description: null,
      language: lang,
      stargazers_count: Math.floor(Math.random() * 500),
      forks_count: Math.floor(Math.random() * 100),
      watchers_count: Math.floor(Math.random() * 50),
      open_issues_count: Math.floor(Math.random() * 20),
      size: Math.floor(Math.random() * 50000),
      pushed_at: new Date(Date.now() - Math.random() * 365 * 86400000).toISOString(),
      created_at: new Date(Date.now() - Math.random() * 1000 * 86400000).toISOString(),
      archived: Math.random() < 0.05,
      fork: false,
      topics: [],
      html_url: 'https://github.com',
      default_branch: 'main',
      visibility: 'public',
    } satisfies GitHubRepo))
  );
  return generateCity(demoRepos, 'demo-city-preview');
}

export { CELL_SIZE };
