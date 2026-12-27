import { useMemo, useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Theme, CityBounds } from '../../types';
import { CELL_SIZE } from '../../lib/cityGenerator';

interface Props { theme: Theme; bounds: CityBounds; weather?: string }

const ROAD_W    = 4.4;
const CURB_W    = 0.28;
const WALK_W    = 1.6;
const ROAD_Y    = 0.01;
const CURB_Y    = 0.08;
const WALK_Y    = 0.065;

// ─── Texture generators ──────────────────────────────────────────────────────

function makeRoadTex(isNight: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = isNight ? '#181818' : '#1E1E1E';
  ctx.fillRect(0, 0, 64, 512);
  ctx.fillStyle = isNight ? 'rgba(230,190,80,0.45)' : 'rgba(240,220,80,0.5)';
  for (let i = 0; i < 9; i++) ctx.fillRect(29, i * 58, 6, 32);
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
  ctx.fillStyle = isNight ? '#828078' : '#B0A898';
  ctx.fillRect(0, 0, 128, 128);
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

function makeGrassTex(isNight: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d')!;
  
  // Base grass color
  const baseColor = isNight ? '#1A2818' : '#4A7A38';
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 256);
  
  let seed = 42;
  const r = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  
  // Grass variation
  for (let i = 0; i < 12000; i++) {
    const v = r();
    if (v > 0.6) ctx.fillStyle = isNight ? 'rgba(40,60,30,0.4)' : 'rgba(80,140,50,0.3)';
    else if (v > 0.3) ctx.fillStyle = isNight ? 'rgba(20,35,15,0.5)' : 'rgba(60,100,40,0.35)';
    else ctx.fillStyle = isNight ? 'rgba(30,45,25,0.3)' : 'rgba(90,130,70,0.25)';
    ctx.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 3);
  }
  
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeSandTex(isNight: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d')!;
  
  ctx.fillStyle = isNight ? '#3A3428' : '#E8D8B8';
  ctx.fillRect(0, 0, 256, 256);
  
  let seed = 77;
  const r = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  
  for (let i = 0; i < 15000; i++) {
    const v = r();
    if (v > 0.5) ctx.fillStyle = isNight ? 'rgba(70,60,45,0.3)' : 'rgba(255,245,220,0.4)';
    else ctx.fillStyle = isNight ? 'rgba(45,38,28,0.4)' : 'rgba(200,180,150,0.3)';
    ctx.fillRect(r() * 256, r() * 256, 1 + r(), 1 + r());
  }
  
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeWaterTex(isNight: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d')!;
  
  const baseColor = isNight ? '#0A1828' : '#1878A8';
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 512, 512);
  
  // Wave patterns
  let seed = 123;
  const r = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  
  for (let i = 0; i < 80; i++) {
    const y = i * 6.4;
    ctx.strokeStyle = isNight ? `rgba(30,60,90,${0.15 + r() * 0.2})` : `rgba(100,180,220,${0.2 + r() * 0.25})`;
    ctx.lineWidth = 1 + r() * 2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x < 512; x += 20) {
      ctx.lineTo(x, y + Math.sin(x * 0.02 + i) * (2 + r() * 3));
    }
    ctx.stroke();
  }
  
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// ─── Animated water surface ──────────────────────────────────────────────────

function AnimatedWater({ isNight, size }: { isNight: boolean; size: number }) {
  const meshRef = useRef<THREE.Mesh>(null);
  const materialRef = useRef<THREE.MeshStandardMaterial>(null);
  
  useFrame(({ clock }) => {
    if (materialRef.current) {
      // Subtle color shimmer
      const t = clock.elapsedTime;
      const shimmer = Math.sin(t * 0.3) * 0.03;
      materialRef.current.roughness = 0.15 + shimmer;
    }
  });
  
  const waterColor = isNight ? '#0A2038' : '#2090C0';
  
  return (
    <mesh ref={meshRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.5, 0]} receiveShadow>
      <planeGeometry args={[size, size, 64, 64]} />
      <meshStandardMaterial
        ref={materialRef}
        color={waterColor}
        metalness={0.1}
        roughness={0.2}
        transparent
        opacity={0.92}
        envMapIntensity={isNight ? 0.3 : 0.8}
      />
    </mesh>
  );
}

// ─── Distant mountains/hills on horizon ──────────────────────────────────────

function DistantHills({ isNight }: { isNight: boolean }) {
  const hillColor = isNight ? '#1A2030' : '#607050';
  const hillColor2 = isNight ? '#151820' : '#506040';
  
  const hills = useMemo(() => {
    let seed = 999;
    const r = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    
    const result: Array<{ pos: [number, number, number]; scale: [number, number, number]; color: string }> = [];
    
    // Create ring of hills around the map
    for (let i = 0; i < 24; i++) {
      const angle = (i / 24) * Math.PI * 2;
      const dist = 380 + r() * 80;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      const height = 25 + r() * 45;
      const width = 60 + r() * 80;
      
      result.push({
        pos: [x, height * 0.3, z],
        scale: [width, height, width * 0.8],
        color: r() > 0.5 ? hillColor : hillColor2,
      });
    }
    
    return result;
  }, [hillColor, hillColor2]);
  
  return (
    <group>
      {hills.map((hill, i) => (
        <mesh key={i} position={hill.pos} scale={hill.scale}>
          <coneGeometry args={[1, 1, 6]} />
          <meshStandardMaterial color={hill.color} roughness={0.95} flatShading />
        </mesh>
      ))}
    </group>
  );
}

// ─── Palm trees for beach/outskirts ──────────────────────────────────────────

function BeachPalms({ bounds, isNight }: { bounds: CityBounds; isNight: boolean }) {
  const palms = useMemo(() => {
    let seed = 555;
    const r = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    
    const result: Array<{ pos: [number, number, number]; rotation: number; scale: number }> = [];
    const cityRadius = Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ) / 2 + 30;
    
    // Ring of palms around the city edge
    for (let i = 0; i < 60; i++) {
      const angle = (i / 60) * Math.PI * 2 + r() * 0.3;
      const dist = cityRadius + 15 + r() * 40;
      result.push({
        pos: [Math.cos(angle) * dist, 0, Math.sin(angle) * dist],
        rotation: r() * Math.PI * 2,
        scale: 0.7 + r() * 0.5,
      });
    }
    
    // Scattered palms further out
    for (let i = 0; i < 40; i++) {
      const angle = r() * Math.PI * 2;
      const dist = cityRadius + 60 + r() * 100;
      result.push({
        pos: [Math.cos(angle) * dist, 0, Math.sin(angle) * dist],
        rotation: r() * Math.PI * 2,
        scale: 0.6 + r() * 0.6,
      });
    }
    
    return result;
  }, [bounds]);
  
  const trunkColor = isNight ? '#3A2820' : '#8B6B4A';
  const leafColor = isNight ? '#1A3018' : '#2A5A20';
  
  return (
    <group>
      {palms.map((palm, i) => (
        <group key={i} position={palm.pos} rotation={[0, palm.rotation, 0]} scale={palm.scale}>
          {/* Trunk */}
          <mesh position={[0, 4, 0]}>
            <cylinderGeometry args={[0.3, 0.5, 8, 6]} />
            <meshStandardMaterial color={trunkColor} roughness={0.9} />
          </mesh>
          {/* Palm fronds */}
          {[0, 1, 2, 3, 4, 5].map(j => (
            <mesh key={j} position={[0, 7.5, 0]} rotation={[0.4, j * Math.PI / 3, 0.2]}>
              <coneGeometry args={[0.8, 5, 4]} />
              <meshStandardMaterial color={leafColor} roughness={0.8} flatShading side={THREE.DoubleSide} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

// ─── Main Ground component ────────────────────────────────────────────────────

export function Ground({ theme, bounds, weather }: Props) {
  const { isNight } = theme;
  const { gridMinX, gridMaxX, gridMinZ, gridMaxZ, occupiedX, occupiedZ } = bounds;

  const cityW = bounds.maxX - bounds.minX + CELL_SIZE;
  const cityD = bounds.maxZ - bounds.minZ + CELL_SIZE;
  const cityCX = (bounds.minX + bounds.maxX) / 2;
  const cityCZ = (bounds.minZ + bounds.maxZ) / 2;
  
  // World extends much further than the city
  const WORLD_SIZE = 1200;
  const BEACH_START = Math.max(cityW, cityD) / 2 + 25;
  const WATER_START = BEACH_START + 60;

  const textures = useMemo(() => {
    const roadTex = makeRoadTex(isNight);
    const walkTex = makeSidewalkTex(isNight);
    const crossTex = makeCrossingTex();
    const grassTex = makeGrassTex(isNight);
    const sandTex = makeSandTex(isNight);
    const waterTex = makeWaterTex(isNight);
    
    grassTex.repeat.set(WORLD_SIZE / 20, WORLD_SIZE / 20);
    sandTex.repeat.set(WORLD_SIZE / 15, WORLD_SIZE / 15);
    waterTex.repeat.set(WORLD_SIZE / 40, WORLD_SIZE / 40);
    
    return { roadTex, walkTex, crossTex, grassTex, sandTex, waterTex };
  }, [isNight]);

  useEffect(() => () => {
    Object.values(textures).forEach(t => t.dispose());
  }, [textures]);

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

  const asphalt = isNight ? '#181818' : '#282828';
  const curbColor = isNight ? '#323230' : '#727068';
  const sidewalkCol = isNight ? '#3A3A38' : '#706860';
  const grassColor = isNight ? '#1A2818' : '#3A6830';
  const urbanGroundColor = isNight ? '#252522' : '#484840';

  return (
    <group>
      {/* ══════════════════════════════════════════════════════════════════════
          LAYER 1: OCEAN (furthest layer, below everything)
          ══════════════════════════════════════════════════════════════════════ */}
      <AnimatedWater isNight={isNight} size={WORLD_SIZE * 2} />
      
      {/* Ocean floor - visible through water */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -8, 0]}>
        <planeGeometry args={[WORLD_SIZE * 2, WORLD_SIZE * 2]} />
        <meshStandardMaterial color={isNight ? '#050810' : '#1A4A60'} roughness={1} />
      </mesh>

      {/* ══════════════════════════════════════════════════════════════════════
          LAYER 2: BEACH (sandy transition around the island)
          ══════════════════════════════════════════════════════════════════════ */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.1, 0]} receiveShadow>
        <ringGeometry args={[WATER_START - 10, WORLD_SIZE * 0.6, 64]} />
        <meshStandardMaterial 
          map={textures.sandTex} 
          color={isNight ? '#3A3428' : '#E0D0A8'} 
          roughness={0.95} 
        />
      </mesh>

      {/* ══════════════════════════════════════════════════════════════════════
          LAYER 3: GRASS/TERRAIN (main land around city)
          ══════════════════════════════════════════════════════════════════════ */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <circleGeometry args={[BEACH_START + 20, 64]} />
        <meshStandardMaterial 
          map={textures.grassTex} 
          color={grassColor} 
          roughness={0.92} 
        />
      </mesh>

      {/* ══════════════════════════════════════════════════════════════════════
          LAYER 4: URBAN GROUND (city block area)
          ══════════════════════════════════════════════════════════════════════ */}
      {hRoads.length > 0 && vRoads.length > 0 && (() => {
        const fillW = Math.max(...hRoads) - Math.min(...hRoads) + CELL_SIZE * 2;
        const fillD = Math.max(...vRoads) - Math.min(...vRoads) + CELL_SIZE * 2;
        const cx = (Math.max(...hRoads) + Math.min(...hRoads)) / 2;
        const cz = (Math.max(...vRoads) + Math.min(...vRoads)) / 2;
        return (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0.001, cz]} receiveShadow>
            <planeGeometry args={[fillW, fillD]} />
            <meshStandardMaterial color={urbanGroundColor} roughness={0.95} />
          </mesh>
        );
      })()}

      {/* ══════════════════════════════════════════════════════════════════════
          LAYER 5: CENTRAL PARK/PLAZA (Town Hall area)
          ══════════════════════════════════════════════════════════════════════ */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]} receiveShadow>
        <circleGeometry args={[CELL_SIZE * 1.2, 32]} />
        <meshStandardMaterial color={isNight ? '#1A2A18' : '#3A6028'} roughness={0.9} />
      </mesh>
      {/* Park border path */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}>
        <ringGeometry args={[CELL_SIZE * 1.1, CELL_SIZE * 1.3, 32]} />
        <meshStandardMaterial color={isNight ? '#2A2A28' : '#787068'} roughness={0.88} />
      </mesh>

      {/* ══════════════════════════════════════════════════════════════════════
          ROADS: N-S (along Z axis)
          ══════════════════════════════════════════════════════════════════════ */}
      {hRoads.map(rx => {
        const rz = (gridMinZ + gridMaxZ) / 2 * CELL_SIZE;
        const repeatCount = roadLenZ / 6;
        const texClone = textures.roadTex.clone();
        texClone.needsUpdate = true;
        texClone.repeat.set(1, repeatCount);
        return (
          <group key={`hr-${rx}`} position={[rx, ROAD_Y, rz]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <planeGeometry args={[ROAD_W, roadLenZ]} />
              <meshStandardMaterial map={texClone} color={asphalt} roughness={0.96} metalness={0.01} />
            </mesh>
            <mesh position={[-(ROAD_W / 2 + CURB_W / 2), CURB_Y - ROAD_Y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[CURB_W, roadLenZ]} />
              <meshStandardMaterial color={curbColor} roughness={0.9} />
            </mesh>
            <mesh position={[ROAD_W / 2 + CURB_W / 2, CURB_Y - ROAD_Y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[CURB_W, roadLenZ]} />
              <meshStandardMaterial color={curbColor} roughness={0.9} />
            </mesh>
            <mesh position={[-(ROAD_W / 2 + CURB_W + WALK_W / 2), WALK_Y - ROAD_Y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[WALK_W, roadLenZ]} />
              <meshStandardMaterial map={textures.walkTex} color={sidewalkCol} roughness={0.88} />
            </mesh>
            <mesh position={[ROAD_W / 2 + CURB_W + WALK_W / 2, WALK_Y - ROAD_Y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[WALK_W, roadLenZ]} />
              <meshStandardMaterial map={textures.walkTex} color={sidewalkCol} roughness={0.88} />
            </mesh>
          </group>
        );
      })}

      {/* ══════════════════════════════════════════════════════════════════════
          ROADS: E-W (along X axis)
          ══════════════════════════════════════════════════════════════════════ */}
      {vRoads.map(rz => {
        const rx = (gridMinX + gridMaxX) / 2 * CELL_SIZE;
        const repeatCount = roadLenX / 6;
        const texClone = textures.roadTex.clone();
        texClone.needsUpdate = true;
        texClone.repeat.set(1, repeatCount);
        texClone.rotation = Math.PI / 2;
        return (
          <group key={`vr-${rz}`} position={[rx, ROAD_Y, rz]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <planeGeometry args={[roadLenX, ROAD_W]} />
              <meshStandardMaterial map={texClone} color={asphalt} roughness={0.96} metalness={0.01} />
            </mesh>
            <mesh position={[0, CURB_Y - ROAD_Y, -(ROAD_W / 2 + CURB_W / 2)]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[roadLenX, CURB_W]} />
              <meshStandardMaterial color={curbColor} roughness={0.9} />
            </mesh>
            <mesh position={[0, CURB_Y - ROAD_Y, ROAD_W / 2 + CURB_W / 2]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[roadLenX, CURB_W]} />
              <meshStandardMaterial color={curbColor} roughness={0.9} />
            </mesh>
            <mesh position={[0, WALK_Y - ROAD_Y, -(ROAD_W / 2 + CURB_W + WALK_W / 2)]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[roadLenX, WALK_W]} />
              <meshStandardMaterial map={textures.walkTex} color={sidewalkCol} roughness={0.88} />
            </mesh>
            <mesh position={[0, WALK_Y - ROAD_Y, ROAD_W / 2 + CURB_W + WALK_W / 2]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[roadLenX, WALK_W]} />
              <meshStandardMaterial map={textures.walkTex} color={sidewalkCol} roughness={0.88} />
            </mesh>
          </group>
        );
      })}

      {/* ══════════════════════════════════════════════════════════════════════
          INTERSECTIONS + CROSSWALKS
          ══════════════════════════════════════════════════════════════════════ */}
      {hRoads.flatMap(rx =>
        vRoads.map(rz => (
          <group key={`int-${rx}-${rz}`} position={[rx, ROAD_Y + 0.001, rz]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <planeGeometry args={[ROAD_W + 0.1, ROAD_W + 0.1]} />
              <meshStandardMaterial color={asphalt} roughness={0.96} metalness={0.01} />
            </mesh>
            <mesh position={[0, 0.002, -(ROAD_W / 2 + 0.4)]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[ROAD_W - 0.4, 0.9]} />
              <meshStandardMaterial map={textures.crossTex} transparent roughness={0.9} />
            </mesh>
            <mesh position={[ROAD_W / 2 + 0.4, 0.002, 0]} rotation={[-Math.PI / 2, Math.PI / 2, 0]}>
              <planeGeometry args={[ROAD_W - 0.4, 0.9]} />
              <meshStandardMaterial map={textures.crossTex} transparent roughness={0.9} />
            </mesh>
          </group>
        ))
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          ENVIRONMENT: Palm trees, distant hills
          ══════════════════════════════════════════════════════════════════════ */}
      <BeachPalms bounds={bounds} isNight={isNight} />
      <DistantHills isNight={isNight} />

      {/* ══════════════════════════════════════════════════════════════════════
          WEATHER EFFECTS
          ══════════════════════════════════════════════════════════════════════ */}
      {weather === 'rain' && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, ROAD_Y + 0.004, 0]}>
          <planeGeometry args={[400, 400]} />
          <meshStandardMaterial color="#304858" metalness={0.95} roughness={0.05} transparent opacity={0.18} depthWrite={false} />
        </mesh>
      )}

      {weather === 'snow' && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
          <circleGeometry args={[BEACH_START, 64]} />
          <meshStandardMaterial color="#E8E8F0" roughness={0.9} transparent opacity={0.4} />
        </mesh>
      )}
    </group>
  );
}
