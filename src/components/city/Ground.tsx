import { useMemo, useEffect } from 'react';
import * as THREE from 'three';
import type { Theme, CityBounds } from '../../types';
import { CELL_SIZE } from '../../lib/cityGenerator';

interface Props { theme: Theme; bounds: CityBounds; weather?: string }

const ROAD_W    = 4.4;   // road carriageway
const CURB_W    = 0.28;  // raised concrete curb on each side
const WALK_W    = 1.6;   // pavement/sidewalk on each side
const ROAD_Y    = 0.01;  // asphalt height above base
const CURB_Y    = 0.08;  // top of curb
const WALK_Y    = 0.065; // pavement height

// ─── Road texture (lane markings) ────────────────────────────────────────────

function makeRoadTex(isNight: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = isNight ? '#181818' : '#1E1E1E';
  ctx.fillRect(0, 0, 64, 512);
  // Centre dashed line
  ctx.fillStyle = isNight ? 'rgba(230,190,80,0.45)' : 'rgba(240,220,80,0.5)';
  for (let i = 0; i < 9; i++) ctx.fillRect(29, i * 58, 6, 32);
  // Edge markings
  ctx.fillStyle = isNight ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.35)';
  ctx.fillRect(2, 0, 3, 512);
  ctx.fillRect(59, 0, 3, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeSidewalkTex(isNight: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d')!;
  const base = isNight ? '#828078' : '#B0A898';
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 128, 128);
  // Paving slab grid
  ctx.strokeStyle = isNight ? 'rgba(0,0,0,0.3)' : 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 1.5;
  for (let i = 32; i < 128; i += 32) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 128); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(128, i); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeGroundTex(isNight: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d')!;
  const base = isNight ? '#252525' : '#606058';
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  // Subtle grass noise
  let seed = 17;
  const r = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 8000; i++) {
    const v = r();
    ctx.fillStyle = v > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.04)';
    ctx.fillRect(r() * 256, r() * 256, 1 + r(), 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeCrossingTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1E1E1E';
  ctx.fillRect(0, 0, 64, 128);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 4; i++) ctx.fillRect(4, 8 + i * 32, 56, 18);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

// ─── Rock / earth texture for island underside ───────────────────────────────

function makeRockTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#4A4238';
  ctx.fillRect(0, 0, 512, 512);
  let seed = 97;
  const r = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  // Rocky noise — varied flecks of light and dark
  for (let i = 0; i < 50000; i++) {
    const v = r();
    const w = 1 + r() * 5;
    const h = w * (0.3 + r() * 1.1);
    if      (v > 0.65) ctx.fillStyle = `rgba(118,100,82,${0.14+r()*0.44})`;
    else if (v > 0.35) ctx.fillStyle = `rgba(20,14,8,${0.12+r()*0.38})`;
    else               ctx.fillStyle = `rgba(66,54,44,${0.08+r()*0.28})`;
    ctx.fillRect(r() * 512, r() * 512, w, h);
  }
  // Horizontal rock strata
  for (let i = 0; i < 28; i++) {
    const y = r() * 512;
    ctx.lineWidth = 1 + r();
    ctx.strokeStyle = r() > 0.5 ? `rgba(0,0,0,${0.18+r()*0.22})` : `rgba(140,118,90,${0.14+r()*0.18})`;
    ctx.beginPath();
    let x = 0; ctx.moveTo(x, y);
    while (x < 512) { x += 12 + r() * 48; ctx.lineTo(x, y + (r() - 0.5) * 12); }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  return tex;
}

// ─── Ground component ─────────────────────────────────────────────────────────

export function Ground({ theme, bounds, weather }: Props) {
  const { isNight } = theme;
  const { gridMinX, gridMaxX, gridMinZ, gridMaxZ, occupiedX, occupiedZ } = bounds;

  // Base ground covers ONLY the city footprint — no extension beyond the outer roads.
  // The area outside the platform is just sky/fog.
  const baseW = bounds.maxX - bounds.minX + CELL_SIZE;
  const baseD = bounds.maxZ - bounds.minZ + CELL_SIZE;

  const { roadTex, walkTex, groundTex, crossTex, rockTex } = useMemo(() => {
    const roadTex   = makeRoadTex(isNight);
    const walkTex   = makeSidewalkTex(isNight);
    const groundTex = makeGroundTex(isNight);
    const crossTex  = makeCrossingTex();
    const rockTex   = makeRockTex();
    groundTex.repeat.set(baseW / 24, baseD / 24);
    return { roadTex, walkTex, groundTex, crossTex, rockTex };
  }, [isNight, baseW, baseD]);

  useEffect(() => () => { roadTex.dispose(); walkTex.dispose(); groundTex.dispose(); crossTex.dispose(); rockTex.dispose(); }, [roadTex, walkTex, groundTex, crossTex, rockTex]);

  // Only draw roads adjacent to occupied building cells
  const occXSet = useMemo(() => new Set(occupiedX), [occupiedX]);
  const occZSet = useMemo(() => new Set(occupiedZ), [occupiedZ]);

  const hRoads = useMemo(() => {
    const r: number[] = [];
    for (let gx = gridMinX; gx < gridMaxX; gx++)
      if (occXSet.has(gx) || occXSet.has(gx + 1)) r.push((gx + 0.5) * CELL_SIZE);
    return r;
  }, [gridMinX, gridMaxX, occXSet]);

  const vRoads = useMemo(() => {
    const r: number[] = [];
    for (let gz = gridMinZ; gz < gridMaxZ; gz++)
      if (occZSet.has(gz) || occZSet.has(gz + 1)) r.push((gz + 0.5) * CELL_SIZE);
    return r;
  }, [gridMinZ, gridMaxZ, occZSet]);

  const roadLenX = hRoads.length > 0
    ? (Math.max(...occupiedX) - Math.min(...occupiedX) + 2) * CELL_SIZE
    : CELL_SIZE * 4;
  const roadLenZ = vRoads.length > 0
    ? (Math.max(...occupiedZ) - Math.min(...occupiedZ) + 2) * CELL_SIZE
    : CELL_SIZE * 4;

  const roadMat     = { roughness: 0.96, metalness: 0.01 };
  const curbColor   = isNight ? '#323230' : '#727068';
  const sidewalkCol = isNight ? '#3A3A38' : '#706860';  // close to base ground — no platform edge
  const asphalt     = isNight ? '#181818' : '#282828';

  // Island platform — 3 tapered layers visible from beneath
  const islandCX = (bounds.minX + bounds.maxX) / 2;
  const islandCZ = (bounds.minZ + bounds.maxZ) / 2;
  const islandW  = baseW + CELL_SIZE * 2.4;   // slightly wider than city
  const islandD  = baseD + CELL_SIZE * 2.4;
  const rockDark = isNight ? '#2E2820' : '#524840';

  return (
    <group position={[0, 0, 0]}>

      {/* ── Island body (3 tapered layers) — visible from below ── */}
      {/* Layer 1 — full width, 10 u deep */}
      <mesh position={[islandCX, -5, islandCZ]} raycast={() => {}}>
        <boxGeometry args={[islandW, 10, islandD]} />
        <meshStandardMaterial map={rockTex} color={rockDark} roughness={0.97} metalness={0.02} />
      </mesh>
      {/* Layer 2 — 86 % width, 8 u deep */}
      <mesh position={[islandCX, -14, islandCZ]} raycast={() => {}}>
        <boxGeometry args={[islandW * 0.86, 8, islandD * 0.86]} />
        <meshStandardMaterial map={rockTex} color={isNight ? '#251F18' : '#453C34'} roughness={0.97} metalness={0.01} />
      </mesh>
      {/* Layer 3 — 68 % width, 7 u deep — forms the island's tapered bottom */}
      <mesh position={[islandCX, -21.5, islandCZ]} raycast={() => {}}>
        <boxGeometry args={[islandW * 0.68, 7, islandD * 0.68]} />
        <meshStandardMaterial map={rockTex} color={isNight ? '#1C1812' : '#38302A'} roughness={0.98} metalness={0} />
      </mesh>
      {/* ── Park / plaza at city centre ── */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]} receiveShadow>
        <planeGeometry args={[CELL_SIZE * 1.6, CELL_SIZE * 1.6]} />
        <meshStandardMaterial color={isNight ? '#1A2A18' : '#3A6028'} roughness={0.95} metalness={0} />
      </mesh>
      {/* Park border */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, 0]}>
        <planeGeometry args={[CELL_SIZE * 1.8, CELL_SIZE * 1.8]} />
        <meshStandardMaterial color={isNight ? '#252522' : '#484840'} roughness={0.97} />
      </mesh>

      {/* Rain puddles — reflective sheen on roads when raining */}
      {weather === 'rain' && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, ROAD_Y + 0.004, 0]}>
          <planeGeometry args={[400, 400]} />
          <meshStandardMaterial color="#304858" metalness={0.95} roughness={0.05} transparent opacity={0.22} depthWrite={false} />
        </mesh>
      )}

      {/* ── City block fill — covers inner road grid so no sky shows between streets ── */}
      {hRoads.length > 0 && vRoads.length > 0 && (() => {
        const fillW = Math.max(...hRoads) - Math.min(...hRoads) + CELL_SIZE * 1.5;
        const fillD = Math.max(...vRoads) - Math.min(...vRoads) + CELL_SIZE * 1.5;
        const cx    = (Math.max(...hRoads) + Math.min(...hRoads)) / 2;
        const cz    = (Math.max(...vRoads) + Math.min(...vRoads)) / 2;
        return (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, -0.005, cz]} receiveShadow>
            <planeGeometry args={[fillW, fillD]} />
            <meshStandardMaterial color={isNight ? '#1E1E1E' : '#505048'} roughness={0.97} metalness={0} />
          </mesh>
        );
      })()}

      {/* ── N-S roads (run along Z, offset on X) ── */}
      {hRoads.map(rx => {
        const rz = (gridMinZ + gridMaxZ) / 2 * CELL_SIZE;
        const repeatCount = roadLenZ / 6;
        const texClone = roadTex.clone();
        texClone.needsUpdate = true;
        texClone.repeat.set(1, repeatCount);
        return (
          <group key={`hr-${rx}`} position={[rx, ROAD_Y, rz]}>
            {/* Asphalt carriageway */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <planeGeometry args={[ROAD_W, roadLenZ]} />
              <meshStandardMaterial map={texClone} color={asphalt} {...roadMat} />
            </mesh>
            {/* Left curb */}
            <mesh position={[-(ROAD_W / 2 + CURB_W / 2), CURB_Y - ROAD_Y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[CURB_W, roadLenZ]} />
              <meshStandardMaterial color={curbColor} roughness={0.9} />
            </mesh>
            {/* Right curb */}
            <mesh position={[ROAD_W / 2 + CURB_W / 2, CURB_Y - ROAD_Y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[CURB_W, roadLenZ]} />
              <meshStandardMaterial color={curbColor} roughness={0.9} />
            </mesh>
            {/* Left sidewalk */}
            <mesh position={[-(ROAD_W / 2 + CURB_W + WALK_W / 2), WALK_Y - ROAD_Y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[WALK_W, roadLenZ]} />
              <meshStandardMaterial map={walkTex} color={sidewalkCol} roughness={0.88} />
            </mesh>
            {/* Right sidewalk */}
            <mesh position={[ROAD_W / 2 + CURB_W + WALK_W / 2, WALK_Y - ROAD_Y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[WALK_W, roadLenZ]} />
              <meshStandardMaterial map={walkTex} color={sidewalkCol} roughness={0.88} />
            </mesh>
          </group>
        );
      })}

      {/* ── E-W roads (run along X, offset on Z) ── */}
      {vRoads.map(rz => {
        const rx = (gridMinX + gridMaxX) / 2 * CELL_SIZE;
        const repeatCount = roadLenX / 6;
        const texClone = roadTex.clone();
        texClone.needsUpdate = true;
        texClone.repeat.set(1, repeatCount);
        texClone.rotation = Math.PI / 2;
        return (
          <group key={`vr-${rz}`} position={[rx, ROAD_Y, rz]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <planeGeometry args={[roadLenX, ROAD_W]} />
              <meshStandardMaterial map={texClone} color={asphalt} {...roadMat} />
            </mesh>
            {/* Top curb */}
            <mesh position={[0, CURB_Y - ROAD_Y, -(ROAD_W / 2 + CURB_W / 2)]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[roadLenX, CURB_W]} />
              <meshStandardMaterial color={curbColor} roughness={0.9} />
            </mesh>
            {/* Bottom curb */}
            <mesh position={[0, CURB_Y - ROAD_Y, ROAD_W / 2 + CURB_W / 2]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[roadLenX, CURB_W]} />
              <meshStandardMaterial color={curbColor} roughness={0.9} />
            </mesh>
            {/* Top sidewalk */}
            <mesh position={[0, WALK_Y - ROAD_Y, -(ROAD_W / 2 + CURB_W + WALK_W / 2)]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[roadLenX, WALK_W]} />
              <meshStandardMaterial map={walkTex} color={sidewalkCol} roughness={0.88} />
            </mesh>
            {/* Bottom sidewalk */}
            <mesh position={[0, WALK_Y - ROAD_Y, ROAD_W / 2 + CURB_W + WALK_W / 2]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[roadLenX, WALK_W]} />
              <meshStandardMaterial map={walkTex} color={sidewalkCol} roughness={0.88} />
            </mesh>
          </group>
        );
      })}

      {/* ── Intersections + crossings ── */}
      {hRoads.flatMap(rx =>
        vRoads.map(rz => (
          <group key={`int-${rx}-${rz}`} position={[rx, ROAD_Y + 0.001, rz]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <planeGeometry args={[ROAD_W + 0.1, ROAD_W + 0.1]} />
              <meshStandardMaterial color={asphalt} roughness={0.96} metalness={0.01} />
            </mesh>
            {/* Crossing on N approach */}
            <mesh position={[0, 0.002, -(ROAD_W / 2 + 0.4)]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[ROAD_W - 0.4, 0.9]} />
              <meshStandardMaterial map={crossTex} transparent roughness={0.9} />
            </mesh>
            {/* Crossing on E approach */}
            <mesh position={[ROAD_W / 2 + 0.4, 0.002, 0]} rotation={[-Math.PI / 2, Math.PI / 2, 0]}>
              <planeGeometry args={[ROAD_W - 0.4, 0.9]} />
              <meshStandardMaterial map={crossTex} transparent roughness={0.9} />
            </mesh>
          </group>
        ))
      )}
    </group>
  );
}
