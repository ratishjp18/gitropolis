import type { GitHubRepo, BuildingData, TreeData, StreetlightData, VehicleData, CityLayout, LanguageStyle, RoofType } from '../types';
import { createRng, hashString, randPick, randFloat, randInt } from './seededRandom';

// ─── Constants ────────────────────────────────────────────────────────────────

const CELL_SIZE = 15;
const MAX_BUILDINGS = 100;

// ─── Language Styles ─────────────────────────────────────────────────────────

const LANGUAGE_STYLES: Record<string, LanguageStyle> = {
  JavaScript:  { baseColor: '#C8A800', metalness: 0.3, roughness: 0.6, roofVariants: ['pointed','modern'],     windowColor: '#FFF5CC', accentColor: '#F7DF1E', label: 'JS Tower'       },
  TypeScript:  { baseColor: '#1A5FAD', metalness: 0.7, roughness: 0.3, roofVariants: ['modern','flat'],        windowColor: '#B8D8FF', accentColor: '#3178C6', label: 'TS Spire'       },
  Python:      { baseColor: '#1E5A8A', metalness: 0.1, roughness: 0.8, roofVariants: ['dome','stepped'],       windowColor: '#C8E0FF', accentColor: '#3776AB', label: 'Pythonic Hall'  },
  Rust:        { baseColor: '#8A2E00', metalness: 0.8, roughness: 0.4, roofVariants: ['industrial','flat'],    windowColor: '#FFD0A0', accentColor: '#CE4A00', label: 'Iron Forge'     },
  Go:          { baseColor: '#007A99', metalness: 0.5, roughness: 0.5, roofVariants: ['flat','stepped'],       windowColor: '#A0F0FF', accentColor: '#00ACD7', label: 'Go Tower'       },
  Ruby:        { baseColor: '#8A1A14', metalness: 0.2, roughness: 0.7, roofVariants: ['dome','pointed'],       windowColor: '#FFC0C0', accentColor: '#CC342D', label: 'Ruby Palace'    },
  Java:        { baseColor: '#8A4800', metalness: 0.4, roughness: 0.5, roofVariants: ['flat','stepped'],       windowColor: '#FFE0B0', accentColor: '#ED8B00', label: 'Enterprise HQ'  },
  'C++':       { baseColor: '#002050', metalness: 0.6, roughness: 0.4, roofVariants: ['industrial','flat'],    windowColor: '#A0C0FF', accentColor: '#004482', label: 'Monolith'       },
  C:           { baseColor: '#333333', metalness: 0.5, roughness: 0.5, roofVariants: ['flat','industrial'],    windowColor: '#CCCCCC', accentColor: '#555555', label: 'C Block'        },
  'C#':        { baseColor: '#5A2A7A', metalness: 0.6, roughness: 0.4, roofVariants: ['modern','stepped'],     windowColor: '#D0B0FF', accentColor: '#9B4F96', label: '.NET Spire'     },
  Swift:       { baseColor: '#8A2010', metalness: 0.8, roughness: 0.2, roofVariants: ['modern','flat'],        windowColor: '#FFD0C0', accentColor: '#F05138', label: 'Swift Pavilion' },
  Kotlin:      { baseColor: '#3A18A0', metalness: 0.6, roughness: 0.3, roofVariants: ['pointed','modern'],     windowColor: '#C8B0FF', accentColor: '#7F52FF', label: 'Kotlin Needle'  },
  PHP:         { baseColor: '#3A3A6A', metalness: 0.1, roughness: 0.9, roofVariants: ['flat','stepped'],       windowColor: '#C0C0FF', accentColor: '#777BB4', label: 'PHP Block'      },
  HTML:        { baseColor: '#8A2810', metalness: 0.2, roughness: 0.7, roofVariants: ['dome','pointed'],       windowColor: '#FFD0C0', accentColor: '#E34F26', label: 'Web Hall'       },
  CSS:         { baseColor: '#0A3A70', metalness: 0.4, roughness: 0.5, roofVariants: ['modern','dome'],        windowColor: '#A0C8FF', accentColor: '#1572B6', label: 'Style Tower'    },
  Shell:       { baseColor: '#1A1A1A', metalness: 0.7, roughness: 0.5, roofVariants: ['flat','industrial'],    windowColor: '#80FF80', accentColor: '#2D2D2D', label: 'Terminal Block'  },
  Dart:        { baseColor: '#003A7A', metalness: 0.6, roughness: 0.4, roofVariants: ['modern','pointed'],     windowColor: '#A0D8FF', accentColor: '#0175C2', label: 'Flutter Tower'  },
  Scala:       { baseColor: '#8A0A0A', metalness: 0.4, roughness: 0.5, roofVariants: ['stepped','dome'],       windowColor: '#FFB0A0', accentColor: '#DC322F', label: 'Scala Hub'      },
  Haskell:     { baseColor: '#3A2A5A', metalness: 0.3, roughness: 0.6, roofVariants: ['dome','pointed'],       windowColor: '#C0A8FF', accentColor: '#5E5086', label: 'Lambda Spire'   },
  Elixir:      { baseColor: '#3A0A5A', metalness: 0.4, roughness: 0.5, roofVariants: ['pointed','modern'],     windowColor: '#D0A0FF', accentColor: '#6E4A7E', label: 'Phoenix Tower'  },
  Vue:         { baseColor: '#1A5A3A', metalness: 0.3, roughness: 0.5, roofVariants: ['modern','flat'],        windowColor: '#A0FFD0', accentColor: '#42B883', label: 'Vue Block'      },
  default:     { baseColor: '#3A4A5A', metalness: 0.3, roughness: 0.6, roofVariants: ['flat','stepped'],       windowColor: '#D0D8E0', accentColor: '#607080', label: 'Mixed Use'      },
};

export const LANGUAGE_COLORS: Record<string, string> = Object.fromEntries(
  Object.entries(LANGUAGE_STYLES).map(([k, v]) => [k, v.accentColor])
);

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

  const maxStars = Math.max(...active.map(r => r.stargazers_count), 1);
  const maxSize  = Math.max(...active.map(r => r.size), 1);

  // 2. Build spiral positions map
  const spiral = spiralCoords();
  const positions: [number, number][] = [];
  for (const pos of spiral) {
    positions.push(pos);
    if (positions.length >= active.length) break;
  }

  // 3. District index per language
  const districtMap = new Map<string, number>();
  sortedGroups.forEach(([lang], i) => districtMap.set(lang, i));

  // 4. Create buildings
  const occupiedSet = new Set<string>();
  const buildings: BuildingData[] = active.map((repo, i) => {
    const [gx, gz] = positions[i];
    occupiedSet.add(`${gx},${gz}`);
    const style = getStyle(repo.language);
    const starRatio  = repo.stargazers_count / maxStars;
    const sizeRatio  = Math.min(repo.size / maxSize, 1);
    const height = Math.max(2.5, 2.5 + starRatio * 20 + Math.log(repo.size + 1) * 0.3);
    const width  = Math.min(Math.max(3.5 + sizeRatio * 4.5, 3.5), 8.5);
    const depth  = Math.min(Math.max(3.5 + sizeRatio * 3.5, 3.5), 7.5);
    const roofType = randPick(rng, style.roofVariants) as RoofType;
    const lang = repo.language ?? 'Other';

    return {
      id: `b-${repo.id}`,
      repo,
      position: [gx * CELL_SIZE, 0, gz * CELL_SIZE],
      gridPos: [gx, gz],
      width, depth, height,
      baseColor: style.baseColor,
      windowBrightness: windowBrightness(repo),
      windowColor: style.windowColor,
      roofType,
      isLandmark: i === 0,
      style,
      districtIndex: districtMap.get(lang) ?? 0,
    };
  });

  // 5. Trees in unoccupied cells near buildings
  const trees: TreeData[] = [];
  const treeCandidates: [number, number][] = [];
  for (const [gx, gz] of positions) {
    for (const [dx, dz] of [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,1],[-1,1],[1,-1]]) {
      const nx = gx + dx, nz = gz + dz;
      const key = `${nx},${nz}`;
      if (!occupiedSet.has(key)) treeCandidates.push([nx, nz]);
    }
  }
  const usedTreeCells = new Set<string>();
  for (const [tx, tz] of treeCandidates) {
    const key = `${tx},${tz}`;
    if (usedTreeCells.has(key) || occupiedSet.has(key)) continue;
    if (rng() > 0.35) continue;
    usedTreeCells.add(key);
    const jitter: [number, number] = [randFloat(rng, -2, 2), randFloat(rng, -2, 2)];
    trees.push({
      id: `t-${tx}-${tz}`,
      position: [tx * CELL_SIZE + jitter[0], 0, tz * CELL_SIZE + jitter[1]],
      scale: randFloat(rng, 0.7, 1.4),
      variant: randInt(rng, 0, 2) as 0|1|2,
    });
  }

  // 6. Streetlights along grid edges
  const streetlights: StreetlightData[] = [];
  const lightCells = new Set<string>();
  for (const b of buildings) {
    const [gx, gz] = b.gridPos;
    for (const [dx, dz] of [[-1,0],[1,0],[0,-1],[0,1]]) {
      const nx = gx + dx, nz = gz + dz;
      const key = `${nx},${nz}`;
      if (!lightCells.has(key) && !occupiedSet.has(key)) {
        lightCells.add(key);
        streetlights.push({
          id: `sl-${nx}-${nz}`,
          position: [nx * CELL_SIZE + randFloat(rng, -1.5, 1.5), 0, nz * CELL_SIZE + randFloat(rng, -1.5, 1.5)],
        });
      }
    }
  }

  // 7. Vehicles on main axes
  const vehicles: VehicleData[] = [];
  const spread = (buildings.length > 0
    ? Math.max(...buildings.map(b => Math.abs(b.gridPos[0])), ...buildings.map(b => Math.abs(b.gridPos[1])))
    : 4) * CELL_SIZE + CELL_SIZE;

  const vehicleColors = ['#FF4444','#FFAA00','#44AAFF','#FFFFFF','#FFFF44','#AA44FF'];
  for (let i = 0; i < 12; i++) {
    const axis = rng() > 0.5;
    const offset = randFloat(rng, -spread, spread);
    const startPos: [number,number,number] = axis
      ? [-spread - 5, 0.3, offset]
      : [offset, 0.3, -spread - 5];
    const dir: [number,number,number] = axis ? [1, 0, 0] : [0, 0, 1];
    vehicles.push({
      id: `v-${i}`,
      startPosition: startPos,
      direction: dir,
      speed: randFloat(rng, 0.04, 0.12),
      color: randPick(rng, vehicleColors),
      length: randFloat(rng, 0.8, 1.6),
    });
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
    vehicles,
    bounds: { minX, maxX, minZ, maxZ, centerX: 0, centerZ: 0, radius },
    stats: {
      totalBuildings: buildings.length,
      dominantLanguage: sortedGroups[0]?.[0] ?? 'Unknown',
      totalStars,
      totalForks,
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
