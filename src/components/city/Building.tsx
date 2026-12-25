/**
 * Performance-first building renderer.
 * Each building uses 5–7 meshes maximum:
 *   1 body · 4 window planes · 1 roof · optional landmark crown
 * Shapes still vary by archetype but via proportions + material, not extra geometry.
 */
import { useRef, useMemo, useState, useCallback } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { BuildingData, Theme } from '../../types';

// ─── Archetype ────────────────────────────────────────────────────────────────

type Archetype = 'glass' | 'podium' | 'artdeco' | 'brutalist' | 'standard' | 'residential' | 'industrial';

const LANG_ARCH: Record<string, Archetype> = {
  TypeScript: 'glass',   Go: 'glass',     Swift: 'glass',   Kotlin: 'glass',  Dart: 'glass',    'C#': 'glass',
  JavaScript: 'podium',  Java: 'podium',  Python: 'podium',
  Ruby: 'artdeco',       Scala: 'artdeco', Haskell: 'artdeco',
  'C++': 'brutalist',    C: 'brutalist',
  PHP: 'standard',       HTML: 'standard', CSS: 'standard',
  Vue: 'residential',    Shell: 'residential',
  Rust: 'industrial',
};

function getArchetypeFromCommits(commits: number): Archetype {
  // All 7 types fit within 0–50 commits; Glass Tower starts at 50
  if (commits >= 50) return 'glass';        // 50+   — glass tower
  if (commits >= 40) return 'artdeco';      // 40–49 — art deco
  if (commits >= 30) return 'podium';       // 30–39 — podium + tower
  if (commits >= 20) return 'standard';     // 20–29 — office block
  if (commits >= 12) return 'residential';  // 12–19 — residential
  if (commits >= 6)  return 'industrial';   // 6–11  — industrial
  return 'brutalist';                       // 0–5   — brutalist
}

function arch(lang: string | null, h: number, isLandmark: boolean, commits: number): Archetype {
  if (isLandmark) return 'glass';
  if (commits > 0) return getArchetypeFromCommits(commits);
  // Fallback when commit count wasn't fetched (e.g. rate-limited)
  return LANG_ARCH[lang ?? ''] ?? (h > 14 ? 'glass' : h > 7 ? 'standard' : 'residential');
}

// ─── Window texture ───────────────────────────────────────────────────────────

function drawWindows(
  ctx: CanvasRenderingContext2D, W: number, H: number,
  brightness: number, archetype: Archetype, seed: number,
) {
  // Clear to transparent — building body shows through, only lit windows are drawn
  ctx.clearRect(0, 0, W, H);

  const cols = archetype === 'glass' ? 6 : archetype === 'brutalist' ? 3 : 5;
  const rows = archetype === 'residential' ? 9 : archetype === 'industrial' ? 5 : 13;
  const cw = W / cols, rh = H / rows;
  const ww = cw * (archetype === 'brutalist' ? 0.86 : 0.60);
  const wh = rh * (archetype === 'glass' ? 0.78 : 0.63);

  let s = seed >>> 0;
  const rand = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };

  for (let row = 0; row < rows; row++) {
    const floorBr = brightness * (0.5 + rand() * 0.95);
    for (let col = 0; col < cols; col++) {
      if (rand() < floorBr) {
        const mon = rand() < 0.10;
        const br  = 0.60 + rand() * 0.40;
        const a   = Math.round((0.85 + rand() * 0.15) * 255).toString(16).padStart(2, '0');
        const r   = Math.round((mon ? 155 : 255) * br).toString(16).padStart(2, '0');
        const g   = Math.round((mon ? 195 : 212) * br).toString(16).padStart(2, '0');
        const bv  = Math.round((mon ? 255 : 130) * br).toString(16).padStart(2, '0');
        ctx.fillStyle = `#${r}${g}${bv}${a}`;
        ctx.fillRect(col * cw + (cw - ww) / 2, (rows - 1 - row) * rh + (rh - wh) / 2, ww, wh);
      }
    }
  }

  if (archetype === 'glass') {
    ctx.strokeStyle = 'rgba(130,175,215,0.22)'; ctx.lineWidth = 1;
    for (let i = 0; i <= cols; i++) { ctx.beginPath(); ctx.moveTo(i * cw, 0); ctx.lineTo(i * cw, H); ctx.stroke(); }
    for (let i = 0; i <= rows; i++) { ctx.beginPath(); ctx.moveTo(0, i * rh); ctx.lineTo(W, i * rh); ctx.stroke(); }
  }
}

function makeWindowTex(brightness: number, archetype: Archetype, seed: number): THREE.CanvasTexture {
  const W = 128, H = 256;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  drawWindows(c.getContext('2d')!, W, H, brightness, archetype, seed);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

// ─── Door ─────────────────────────────────────────────────────────────────────

function Door({ w, d, archetype }: { w: number; d: number; archetype: Archetype }) {
  const doorW = Math.min(1.5, w * 0.30);
  const doorH = archetype === 'glass' || archetype === 'podium' ? 2.6 : 2.0;
  const front = d / 2 + 0.03;

  return (
    <group position={[0, 0, front]}>
      {/* Steps */}
      <mesh position={[0, 0.09, 0.22]} receiveShadow>
        <boxGeometry args={[doorW + 1.0, 0.18, 0.46]} />
        <meshStandardMaterial color="#252530" roughness={0.92} />
      </mesh>
      <mesh position={[0, 0.22, 0.10]} receiveShadow>
        <boxGeometry args={[doorW + 0.5, 0.18, 0.22]} />
        <meshStandardMaterial color="#2C2C38" roughness={0.92} />
      </mesh>
      {/* Door frame */}
      <mesh position={[0, doorH / 2 + 0.1, 0]}>
        <boxGeometry args={[doorW + 0.22, doorH + 0.18, 0.08]} />
        <meshStandardMaterial color="#16181E" metalness={0.4} roughness={0.6} />
      </mesh>
      {/* Door panels (glass-tinted) */}
      <mesh position={[0, doorH / 2 + 0.1, 0.05]}>
        <boxGeometry args={[doorW - 0.08, doorH - 0.1, 0.05]} />
        <meshStandardMaterial color="#1E3A50" metalness={0.1} roughness={0.05} transparent opacity={0.70} />
      </mesh>
      {/* Centre divider */}
      <mesh position={[0, doorH / 2 + 0.1, 0.07]}>
        <boxGeometry args={[0.055, doorH - 0.1, 0.03]} />
        <meshStandardMaterial color="#16181E" metalness={0.6} roughness={0.4} />
      </mesh>
      {/* Door handles */}
      {([-1, 1] as const).map(side => (
        <mesh key={side} position={[side * doorW * 0.26, doorH * 0.44, 0.09]}>
          <cylinderGeometry args={[0.025, 0.025, 0.20, 7]} />
          <meshStandardMaterial color="#AAAAAA" metalness={0.95} roughness={0.1} />
        </mesh>
      ))}
      {/* Canopy (glass + podium towers only) */}
      {(archetype === 'glass' || archetype === 'podium') && (
        <mesh position={[0, doorH + 0.5, 0.40]}>
          <boxGeometry args={[doorW + 1.4, 0.09, 0.85]} />
          <meshStandardMaterial color="#1A1E24" metalness={0.5} roughness={0.5} />
        </mesh>
      )}
    </group>
  );
}

// ─── Global texture cache ─────────────────────────────────────────────────────
// Keyed by `${repoId}-${themeId}` so dark/light mode get separate textures
// but textures survive React Strict Mode double-mounts.
const WIN_TEX_CACHE = new Map<string, THREE.CanvasTexture>();

function getWindowTex(brightness: number, archetype: Archetype, seed: number, themeId: string): THREE.CanvasTexture {
  const key = `${seed}-${themeId}`;
  if (WIN_TEX_CACHE.has(key)) return WIN_TEX_CACHE.get(key)!;
  const tex = makeWindowTex(brightness, archetype, seed);
  WIN_TEX_CACHE.set(key, tex);
  return tex;
}

function LandmarkCrown({ y, color }: { y: number; color: string }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (ref.current) {
      ref.current.rotation.y = clock.getElapsedTime() * 0.55;
      ref.current.position.y = y + 1.4 + Math.sin(clock.getElapsedTime() * 1.1) * 0.28;
    }
  });
  return (
    <mesh ref={ref} position={[0, y + 1.4, 0]}>
      <octahedronGeometry args={[0.65, 0]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.8} />
    </mesh>
  );
}

// ─── Main Building ────────────────────────────────────────────────────────────

interface Props {
  data: BuildingData; theme: Theme;
  isSelected: boolean; isHighlighted: boolean; isDimmed: boolean;
  onHover: (b: BuildingData | null) => void;
  onClick: (b: BuildingData) => void;
}

export function Building({ data, theme, isSelected, isHighlighted, isDimmed, onHover, onClick }: Props) {
  const [hovered, setHovered] = useState(false);
  const groupRef  = useRef<THREE.Group>(null);
  const bodyRef   = useRef<THREE.Mesh>(null);

  const archetype = useMemo(() =>
    arch(data.repo.language, data.height, data.isLandmark, data.repo.commitCount ?? 0),
    [data.repo.language, data.height, data.isLandmark, data.repo.commitCount]);

  // Window texture — global cache, created once per building, never recreated
  const windowTex = getWindowTex(data.windowBrightness, archetype, data.repo.id, theme.id);

  // LOD — hide detail elements when far from camera
  const detailRef = useRef<THREE.Group>(null);
  const lodTick   = useRef(0);

  // Body colour: base tinted by theme
  const bodyColor = useMemo(() => {
    const base = new THREE.Color(data.baseColor);
    // Theme tint (subtle)
    base.lerp(new THREE.Color(theme.buildingTint), theme.buildingTintStrength);
    // Type-specific colour blend — instant visual identification
    const typeColors: Partial<Record<Archetype, string>> = {
      brutalist:   '#484440',  // raw concrete grey
      industrial:  '#4A2E18',  // dark factory rust
      residential: '#7A5030',  // warm terracotta brick
      standard:    '#344858',  // cool steel grey-blue
      podium:      '#304050',  // corporate slate
      artdeco:     '#6A5818',  // warm sandstone gold
      glass:       '#1A4A70',  // deep glass blue
    };
    const tc = typeColors[archetype];
    if (tc) base.lerp(new THREE.Color(tc), 0.60);
    return '#' + base.getHexString();
  }, [data.baseColor, theme.buildingTint, theme.buildingTintStrength, archetype]);

  // Roof colour: slightly lighter than body
  const roofColor = useMemo(() => '#' + new THREE.Color(bodyColor).multiplyScalar(1.2).getHexString(), [bodyColor]);

  // Archetype-driven proportions — dramatic differences in shape
  const { w, h, d } = useMemo(() => {
    let { width: w, depth: d, height: h } = data;
    switch (archetype) {
      case 'brutalist':
        w = Math.min(w * 1.9, 12); d = Math.min(d * 1.7, 11); h = Math.max(h * 0.45, 2.5); break;
      case 'industrial':
        w = Math.min(w * 1.5, 11); d = Math.min(d * 1.4, 10); h = Math.max(h * 0.60, 3.0); break;
      case 'residential':
        w = w * 0.88; d = d * 0.82; h = Math.min(h * 0.75, 13); break;
      case 'glass':
        w = Math.max(w * 0.68, 3.2); d = Math.max(d * 0.68, 3.2); h = h * 1.25; break;
      case 'artdeco':
        h = h * 0.95; break;
      case 'podium':
        h = h * 1.0; break;
    }
    return { w, h, d };
  }, [data.width, data.depth, data.height, archetype]);

  useFrame(({ camera }) => {
    if (groupRef.current) {
      const target = (hovered || isSelected) ? 1.02 : 1.0;
      groupRef.current.scale.y += (target - groupRef.current.scale.y) * 0.1;
    }
    if (bodyRef.current) {
      const mat = bodyRef.current.material as THREE.MeshStandardMaterial;
      // Emissive: selected=0.30, highlighted=0.55, hovered=0.08, normal=0
      const targetEI = isSelected ? 0.30 : isHighlighted ? 0.55 : (hovered ? 0.08 : 0);
      mat.emissiveIntensity += (targetEI - mat.emissiveIntensity) * 0.15;
      // Dim non-matching buildings: lerp color toward dark, restore when un-dimmed
      const targetR = isDimmed ? 0.06 : (hovered ? 1.3 : 1.0);
      mat.color.r += (new THREE.Color(bodyColor).r * targetR - mat.color.r) * 0.08;
      mat.color.g += (new THREE.Color(bodyColor).g * targetR - mat.color.g) * 0.08;
      mat.color.b += (new THREE.Color(bodyColor).b * targetR - mat.color.b) * 0.08;
    }
    // LOD: check every 30 frames
    lodTick.current++;
    if (lodTick.current % 30 === 0 && detailRef.current && groupRef.current) {
      const dist = camera.position.distanceTo(groupRef.current.position);
      detailRef.current.visible = dist < 90;
    }
  });

  const handlePointerOver = useCallback((e: THREE.Event) => {
    // @ts-expect-error stopPropagation
    e.stopPropagation();
    setHovered(true); onHover(data);
    document.body.style.cursor = 'pointer';
  }, [data, onHover]);

  const handlePointerOut = useCallback(() => {
    setHovered(false); onHover(null);
    document.body.style.cursor = 'default';
  }, [onHover]);

  const handleClick = useCallback((e: THREE.Event) => {
    // @ts-expect-error stopPropagation
    e.stopPropagation();
    onClick(data);
  }, [data, onClick]);

  const hoverColor = isSelected ? '#ffffff' : (data.style.accentColor ?? '#888888');
  const halfH = h / 2;

  // Window plane helper — only front/back/sides
  const winMat = <meshBasicMaterial map={windowTex} transparent alphaTest={0.05} depthWrite={false} />;

  return (
    <group ref={groupRef} position={data.position}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
      onClick={handleClick}
    >
      {/* ── Foundation pad ── */}
      <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[w + 2.0, d + 2.0]} />
        <meshStandardMaterial color="#1C1C20" roughness={0.97} metalness={0} />
      </mesh>


      {/* ═══════════════════════════════════════════════════════════════════════
          PER-ARCHETYPE DISTINCTIVE SHAPES
          Each type has a unique silhouette impossible to confuse with others.
         ═══════════════════════════════════════════════════════════════════════ */}

      {/* ── BRUTALIST: massive squat slab, heavy overhang, 3 bold bands ── */}
      {archetype === 'brutalist' && (<>
        <mesh ref={bodyRef} position={[0, halfH, 0]} castShadow receiveShadow>
          <boxGeometry args={[w, h, d]} />
          <meshStandardMaterial color={bodyColor} roughness={0.98} metalness={0.0} emissive={hoverColor} emissiveIntensity={0} />
        </mesh>
        {/* Top overhang — wider than body, brutal cantilever */}
        <mesh position={[0, h + 0.3, 0]} castShadow>
          <boxGeometry args={[w + 2.4, 0.6, d + 2.4]} />
          <meshStandardMaterial color={roofColor} roughness={0.98} />
        </mesh>
        {/* 3 horizontal concrete bands */}
        {[0.3, 0.55, 0.78].map((frac, i) => (
          <mesh key={i} position={[0, h * frac, 0]}>
            <boxGeometry args={[w + 0.5, 0.45, d + 0.5]} />
            <meshStandardMaterial color={'#' + new THREE.Color(bodyColor).multiplyScalar(0.75).getHexString()} roughness={0.99} />
          </mesh>
        ))}
        {/* Ribbon windows (front only — wide horizontal strips) */}
        {[0.22, 0.45, 0.68].map((frac, i) => (
          <mesh key={i} position={[0, h * frac + 0.6, d / 2 + 0.04]}>
            <planeGeometry args={[w * 0.9, h * 0.14]} />
            {winMat}
          </mesh>
        ))}
      </>)}

      {/* ── INDUSTRIAL: dark factory block, sawtooth roof, chimney ── */}
      {archetype === 'industrial' && (<>
        <mesh ref={bodyRef} position={[0, halfH, 0]} castShadow receiveShadow>
          <boxGeometry args={[w, h, d]} />
          <meshStandardMaterial color={bodyColor} roughness={0.95} metalness={0.0} emissive={hoverColor} emissiveIntensity={0} />
        </mesh>
        {/* Sawtooth peaks (3 cones rotated 45°) */}
        {[-w * 0.28, 0, w * 0.28].map((x, i) => (
          <mesh key={i} position={[x, h + 0.9, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[w * 0.19, 1.8, 4]} />
            <meshStandardMaterial color={'#' + new THREE.Color(bodyColor).multiplyScalar(0.65).getHexString()} roughness={0.9} />
          </mesh>
        ))}
        {/* Chimney */}
        <mesh position={[w * 0.32, h + 2.8, -d * 0.18]} castShadow>
          <cylinderGeometry args={[0.28, 0.33, 3.5, 8]} />
          <meshStandardMaterial color="#2A2820" roughness={0.9} />
        </mesh>
        <mesh position={[w * 0.32, h + 4.6, -d * 0.18]}>
          <cylinderGeometry args={[0.38, 0.28, 0.4, 8]} />
          <meshStandardMaterial color="#1A1810" roughness={0.9} />
        </mesh>
        {/* Large factory windows on front */}
        {[-w * 0.25, 0, w * 0.25].map((x, i) => (
          <mesh key={i} position={[x, h * 0.55, d / 2 + 0.04]}>
            <planeGeometry args={[w * 0.22, h * 0.42]} />
            {winMat}
          </mesh>
        ))}
        <mesh position={[0, halfH, -d / 2 - 0.04]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[w * 0.7, h * 0.6]} />{winMat}
        </mesh>
      </>)}

      {/* ── RESIDENTIAL: warm brick, prominent balconies protruding out ── */}
      {archetype === 'residential' && (<>
        <mesh ref={bodyRef} position={[0, halfH, 0]} castShadow receiveShadow>
          <boxGeometry args={[w, h, d]} />
          <meshStandardMaterial color={bodyColor} roughness={0.88} metalness={0.0} emissive={hoverColor} emissiveIntensity={0} />
        </mesh>
        {/* Balconies — clearly protruding slabs every ~2.8 units */}
        {Array.from({ length: Math.floor(h / 2.8) }, (_, i) => (
          <group key={i}>
            <mesh position={[0, 1.4 + i * 2.8, d / 2 + 0.55]} receiveShadow>
              <boxGeometry args={[w * 0.72, 0.14, 1.1]} />
              <meshStandardMaterial color="#888078" roughness={0.9} />
            </mesh>
            {/* Railing */}
            <mesh position={[0, 1.4 + i * 2.8 + 0.55, d / 2 + 1.0]}>
              <boxGeometry args={[w * 0.72, 0.9, 0.06]} />
              <meshBasicMaterial color="#606060" transparent opacity={0.5} />
            </mesh>
          </group>
        ))}
        {/* Pitched roof */}
        <mesh position={[0, h + 0.9, 0]} castShadow>
          <coneGeometry args={[Math.min(w, d) * 0.65, 1.8, 4]} />
          <meshStandardMaterial color={roofColor} roughness={0.88} />
        </mesh>
        <mesh position={[0, halfH, d / 2 + 0.04]}><planeGeometry args={[w, h]} />{winMat}</mesh>
        <mesh position={[0, halfH, -d / 2 - 0.04]} rotation={[0, Math.PI, 0]}><planeGeometry args={[w, h]} />{winMat}</mesh>
        <mesh position={[-w / 2 - 0.04, halfH, 0]} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[d, h]} />{winMat}</mesh>
        <mesh position={[w / 2 + 0.04, halfH, 0]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[d, h]} />{winMat}</mesh>
      </>)}

      {/* ── STANDARD OFFICE: rectangular slab, 4 corner fins, uniform grid ── */}
      {archetype === 'standard' && (<>
        <mesh ref={bodyRef} position={[0, halfH, 0]} castShadow receiveShadow>
          <boxGeometry args={[w, h, d]} />
          <meshStandardMaterial color={bodyColor} roughness={0.5} metalness={0.35} emissive={hoverColor} emissiveIntensity={0} />
        </mesh>
        {/* Corner fins — 4 vertical slabs at corners */}
        {([[1,1],[-1,1],[1,-1],[-1,-1]] as [number,number][]).map(([sx,sz],i) => (
          <mesh key={i} position={[sx*(w/2+0.08), halfH, sz*(d/2+0.08)]} castShadow>
            <boxGeometry args={[0.35, h+0.3, 0.35]} />
            <meshStandardMaterial color={'#' + new THREE.Color(bodyColor).multiplyScalar(0.7).getHexString()} metalness={0.5} roughness={0.4} />
          </mesh>
        ))}
        {/* Flat top parapet */}
        <mesh position={[0, h + 0.18, 0]}>
          <boxGeometry args={[w + 0.6, 0.35, d + 0.6]} />
          <meshStandardMaterial color={roofColor} metalness={0.3} roughness={0.6} />
        </mesh>
        <mesh position={[0, halfH, d / 2 + 0.04]}><planeGeometry args={[w, h]} />{winMat}</mesh>
        <mesh position={[0, halfH, -d / 2 - 0.04]} rotation={[0, Math.PI, 0]}><planeGeometry args={[w, h]} />{winMat}</mesh>
        <mesh position={[-w / 2 - 0.04, halfH, 0]} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[d, h]} />{winMat}</mesh>
        <mesh position={[w / 2 + 0.04, halfH, 0]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[d, h]} />{winMat}</mesh>
      </>)}

      {/* ── PODIUM + TOWER: very distinct two-part shape ── */}
      {archetype === 'podium' && (() => {
        const pH = h * 0.30, tH = h * 0.70;
        const tW = w * 0.58, tD = d * 0.58;
        return (<>
          {/* Wide podium base */}
          <mesh ref={bodyRef} position={[0, pH / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, pH, d]} />
            <meshStandardMaterial color={bodyColor} roughness={0.92} metalness={0.0} emissive={hoverColor} emissiveIntensity={0} />
          </mesh>
          {/* Visible podium cornice */}
          <mesh position={[0, pH + 0.18, 0]}>
            <boxGeometry args={[w + 0.8, 0.36, d + 0.8]} />
            <meshStandardMaterial color={'#' + new THREE.Color(bodyColor).multiplyScalar(0.7).getHexString()} roughness={0.9} />
          </mesh>
          {/* Slim tower above */}
          <mesh position={[0, pH + tH / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[tW, tH, tD]} />
            <meshStandardMaterial color={'#' + new THREE.Color(bodyColor).lerp(new THREE.Color('#2A5878'), 0.4).getHexString()} roughness={0.3} metalness={0.5} emissive={hoverColor} emissiveIntensity={0} />
          </mesh>
          {/* Tower glass overlay */}
          {[
            [0, pH + tH/2, tD/2+0.03, 0],
            [0, pH + tH/2, -tD/2-0.03, Math.PI],
            [-tW/2-0.03, pH + tH/2, 0, -Math.PI/2],
            [tW/2+0.03, pH + tH/2, 0, Math.PI/2],
          ].map(([x,y,z,ry],i)=>(
            <mesh key={i} position={[x as number,y as number,z as number]} rotation={[0,ry as number,0]}>
              <planeGeometry args={[(i<2?tW:tD)-0.1,tH-0.1]}/>
              <meshStandardMaterial color="#7AA8C8" metalness={0.1} roughness={0.06} transparent opacity={0.6} envMapIntensity={2}/>
            </mesh>
          ))}
          {/* Windows */}
          <mesh position={[0, pH/2, d/2+0.04]}><planeGeometry args={[w,pH]}/>{winMat}</mesh>
          <mesh position={[0, pH+tH/2, tD/2+0.05]}><planeGeometry args={[tW,tH]}/>{winMat}</mesh>
          <mesh position={[0, pH+tH/2, -tD/2-0.05]} rotation={[0,Math.PI,0]}><planeGeometry args={[tW,tH]}/>{winMat}</mesh>
          {/* Tower flat top + antenna */}
          <mesh position={[0, pH+tH+0.15, 0]}>
            <boxGeometry args={[tW+0.2, 0.3, tD+0.2]}/>
            <meshStandardMaterial color={roofColor} metalness={0.4} roughness={0.5}/>
          </mesh>
          <mesh position={[0, pH+tH+2.2, 0]}>
            <cylinderGeometry args={[0.055, 0.055, 4.0, 5]}/>
            <meshStandardMaterial color="#484E56" metalness={0.8} roughness={0.3}/>
          </mesh>
        </>);
      })()}

      {/* ── ART DECO: 3 dramatic stepped tiers, gold ornament ── */}
      {archetype === 'artdeco' && (() => {
        const s1H = h * 0.38, s2H = h * 0.33, s3H = h * 0.29;
        const s2W = w * 0.72, s2D = d * 0.72;
        const s3W = w * 0.48, s3D = d * 0.48;
        return (<>
          {/* Tier 1 — full width */}
          <mesh ref={bodyRef} position={[0, s1H / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, s1H, d]} />
            <meshStandardMaterial color={bodyColor} roughness={0.88} metalness={0.0} emissive={hoverColor} emissiveIntensity={0} />
          </mesh>
          <mesh position={[0, s1H + 0.14, 0]}>
            <boxGeometry args={[w + 0.3, 0.28, d + 0.3]}/>
            <meshStandardMaterial color="#C4A850" metalness={0.5} roughness={0.4}/>
          </mesh>
          {/* Tier 2 — 72% width */}
          <mesh position={[0, s1H + s2H / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[s2W, s2H, s2D]} />
            <meshStandardMaterial color={bodyColor} roughness={0.86} metalness={0.0} emissive={hoverColor} emissiveIntensity={0} />
          </mesh>
          <mesh position={[0, s1H + s2H + 0.14, 0]}>
            <boxGeometry args={[s2W + 0.25, 0.26, s2D + 0.25]}/>
            <meshStandardMaterial color="#C4A850" metalness={0.5} roughness={0.4}/>
          </mesh>
          {/* Tier 3 — 48% width */}
          <mesh position={[0, s1H + s2H + s3H / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[s3W, s3H, s3D]} />
            <meshStandardMaterial color={bodyColor} roughness={0.84} metalness={0.0} emissive={hoverColor} emissiveIntensity={0} />
          </mesh>
          {/* Gold crown spire */}
          <mesh position={[0, s1H + s2H + s3H + 1.0, 0]} castShadow>
            <cylinderGeometry args={[0.08, 0.5, 2.2, 8]}/>
            <meshStandardMaterial color="#C4A850" metalness={0.6} roughness={0.4}/>
          </mesh>
          {/* Windows per tier */}
          <mesh position={[0, s1H/2, d/2+0.04]}><planeGeometry args={[w, s1H]}/>{winMat}</mesh>
          <mesh position={[0, s1H/2, -d/2-0.04]} rotation={[0,Math.PI,0]}><planeGeometry args={[w, s1H]}/>{winMat}</mesh>
          <mesh position={[0, s1H+s2H/2, s2D/2+0.04]}><planeGeometry args={[s2W, s2H]}/>{winMat}</mesh>
          <mesh position={[0, s1H+s2H+s3H/2, s3D/2+0.04]}><planeGeometry args={[s3W, s3H]}/>{winMat}</mesh>
        </>);
      })()}

      {/* ── GLASS TOWER: slim curtain wall, all 4 faces, spire ── */}
      {archetype === 'glass' && (<>
        <mesh ref={bodyRef} position={[0, halfH, 0]} castShadow receiveShadow>
          <boxGeometry args={[w, h, d]} />
          <meshStandardMaterial color={bodyColor} roughness={0.08} metalness={0.12} emissive={hoverColor} emissiveIntensity={0} />
        </mesh>
        {/* Glass curtain all 4 faces */}
        {([
          [0, halfH, d/2+0.04, 0],
          [0, halfH, -d/2-0.04, Math.PI],
          [-w/2-0.04, halfH, 0, -Math.PI/2],
          [w/2+0.04, halfH, 0, Math.PI/2],
        ] as [number,number,number,number][]).map(([x,y,z,ry],i)=>(
          <mesh key={i} position={[x,y,z]} rotation={[0,ry,0]}>
            <planeGeometry args={[(i<2?w:d)-0.1,h-0.1]}/>
            <meshStandardMaterial color="#7AA8C8" metalness={0.08} roughness={0.05} transparent opacity={0.72} envMapIntensity={2.5}/>
          </mesh>
        ))}
        {/* Windows */}
        <mesh position={[0,halfH,d/2+0.05]}><planeGeometry args={[w,h]}/>{winMat}</mesh>
        <mesh position={[0,halfH,-d/2-0.05]} rotation={[0,Math.PI,0]}><planeGeometry args={[w,h]}/>{winMat}</mesh>
        <mesh position={[-w/2-0.05,halfH,0]} rotation={[0,-Math.PI/2,0]}><planeGeometry args={[d,h]}/>{winMat}</mesh>
        <mesh position={[w/2+0.05,halfH,0]} rotation={[0,Math.PI/2,0]}><planeGeometry args={[d,h]}/>{winMat}</mesh>
        {/* Mechanical penthouse */}
        <mesh position={[0, h + 1.2, 0]} castShadow>
          <boxGeometry args={[w*0.5, 2.4, d*0.5]}/>
          <meshStandardMaterial color="#1A2530" metalness={0.5} roughness={0.4}/>
        </mesh>
        {/* Spire */}
        <mesh position={[0, h + 3.8, 0]}>
          <cylinderGeometry args={[0.055, 0.055, 4.5, 6]}/>
          <meshStandardMaterial color="#484E56" metalness={0.8} roughness={0.3}/>
        </mesh>
        {/* Beacon */}
        <mesh position={[0, h + 6.1, 0]}>
          <sphereGeometry args={[0.14, 8, 6]}/>
          <meshStandardMaterial color={theme.accentColor} emissive={theme.accentColor} emissiveIntensity={2.0}/>
        </mesh>
      </>)}

      {/* Landmark crown */}
      {/* ── LOD detail group — door + crown hidden when > 90 units away ── */}
      <group ref={detailRef}>
        {data.isLandmark && <LandmarkCrown y={h} color={theme.accentColor} />}
        <Door w={w} d={d} archetype={archetype} />
      </group>

      {/* Selection ring */}
      {isSelected && (
        <mesh position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[Math.max(w, d) * 0.65, Math.max(w, d) * 0.78, 32]} />
          <meshBasicMaterial color={theme.accentColor} transparent opacity={0.75} side={THREE.DoubleSide} />
        </mesh>
      )}
    </group>
  );
}
