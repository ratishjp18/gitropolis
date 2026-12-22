/**
 * Gitropolis Town Hall — Burj Khalifa Landmark (v4)
 *
 * Geometry fixes from v3:
 * · Wing placement: inner face now extends into the core by GAP_FILL so the
 *   hexagonal vertex gap is fully covered — no exposed holes
 * · Base 22% narrower, wings 18% shorter → more elegant, doesn't crowd neighbours
 * · 12-sided core + π/12 rotation → faces align with wing directions, smooth junction
 * · Window overlays use face-proportional textures with renderOrder
 * · Daytime glass color brightened + metalness raised for visible reflections
 */
import { useRef, useMemo, useCallback } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { Theme } from '../../types';

interface Props {
  position:      [number, number, number];
  theme:         Theme;
  cityMaxHeight: number;
  totalCommits:  number;
  onClick:       () => void;
}

// ─── Procedural facade texture ────────────────────────────────────────────────
const _TC: Map<string, THREE.CanvasTexture> = new Map();

function faceTex(fW: number, fH: number, night: boolean, bright: number, seed: number): THREE.CanvasTexture {
  const k = `${fW.toFixed(2)},${fH.toFixed(2)},${night},${bright.toFixed(2)},${seed}`;
  if (_TC.has(k)) return _TC.get(k)!;

  const WIN_W = 0.50, FLOOR_H = 0.65;
  const cols   = Math.max(3, Math.round(fW / WIN_W));
  const floors = Math.max(3, Math.round(fH / FLOOR_H));
  const W = Math.min(512, cols * 50);
  const H = Math.min(1024, floors * 42);

  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d')!;

  // Glass gradient
  const gr = ctx.createLinearGradient(0, 0, W, H);
  if (night) {
    gr.addColorStop(0,'#0A1828'); gr.addColorStop(1,'#0E2238');
  } else {
    gr.addColorStop(0,'#2A4E72'); gr.addColorStop(1,'#305878');
  }
  ctx.fillStyle = gr; ctx.fillRect(0,0,W,H);

  const cw = W/cols, fh = H/floors;
  const ww = cw - 2.5, wh = fh - 3.5;

  let s = (seed * 0xA3B4 + 0x2F1C) >>> 0;
  const rng = () => { s=(Math.imul(s,1664525)+1013904223)>>>0; return s/4294967296; };

  for (let f=0; f<floors; f++) {
    const fy = (floors-1-f)*fh;
    for (let c=0; c<cols; c++) {
      const lit = rng() < bright;
      if (lit && night) {
        const br = 0.52+rng()*0.48, mon = rng()<0.07;
        ctx.fillStyle = mon
          ? `rgba(${Math.round(155*br)},${Math.round(195*br)},${Math.round(255*br)},0.72)`
          : `rgba(${Math.round(255*br)},${Math.round(218*br)},${Math.round(148*br)},0.70)`;
      } else if (!night && rng()<0.55) {
        // Daytime sky-reflection tint — clearly visible
        const v = 55+rng()*35;
        ctx.fillStyle = `rgba(${v+10},${v+40},${v+70},0.60)`;
      } else {
        ctx.fillStyle = night ? 'rgba(5,15,28,0.80)' : 'rgba(20,45,72,0.65)';
      }
      ctx.fillRect(c*cw+1.5, fy+2, ww, wh);
    }
    // Horizontal floor band
    ctx.fillStyle = night ? 'rgba(80,138,188,0.32)' : 'rgba(100,158,210,0.28)';
    ctx.fillRect(0, fy-0.5, W, 2);
  }
  // Vertical mullions
  ctx.fillStyle = night ? 'rgba(100,152,198,0.38)' : 'rgba(130,175,220,0.32)';
  for (let c=0; c<=cols; c++) ctx.fillRect(c*cw-0.5, 0, 1.5, H);
  // Edge column accents
  ctx.fillStyle = night ? 'rgba(140,185,225,0.55)' : 'rgba(165,205,240,0.45)';
  ctx.fillRect(0,0,4,H); ctx.fillRect(W-4,0,4,H);

  const t = new THREE.CanvasTexture(cv);
  t.needsUpdate = true;
  _TC.set(k, t);
  return t;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const _alumMat = new THREE.MeshStandardMaterial({ color:'#8AAAC8', metalness:0.82, roughness:0.20, envMapIntensity:2.5 });

function WM(tex: THREE.CanvasTexture) {
  return <meshBasicMaterial map={tex} transparent alphaTest={0.01} depthWrite={false} />;
}

// ─── Wing ─────────────────────────────────────────────────────────────────────
interface WingP {
  coreR: number; angleRad: number;
  length: number; width: number; secH: number; yBase: number;
  glassColor: string; night: boolean; bright: number; si: number;
}

function Wing({ coreR, angleRad, length, width, secH, yBase, glassColor, night, bright, si }: WingP) {
  // ── Gap fix: extend wing inner face INTO the core by GAP_FILL ──────────────
  // The hex prism flat face is at coreR × cos(30°) = 0.866 × coreR
  // Extending into the core by (coreR - 0.866×coreR) = 0.134×coreR covers the vertex gap
  const GAP   = coreR * 0.18;         // extra depth into core (hides hex vertex)
  const extL  = length + GAP;         // total box depth (outer face stays in place)
  // Center: outer face at coreR+length, inner face at coreR-GAP
  // → center at (coreR+length + coreR-GAP)/2 = coreR + (length-GAP)/2
  const cx    = Math.sin(angleRad) * (coreR + (length - GAP) / 2);
  const cz    = Math.cos(angleRad) * (coreR + (length - GAP) / 2);

  // Face-proportionate textures
  const tOuter = faceTex(width,  secH, night, bright,       si*10+1);
  const tSideL = faceTex(length, secH, night, bright,       si*10+3);
  const tSideR = faceTex(length, secH, night, bright*0.95,  si*10+4);
  const OFF = 0.028;

  return (
    <group position={[cx, yBase+secH/2, cz]} rotation={[0,-angleRad,0]}>
      {/* Wing body */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[width, secH, extL]} />
        <meshStandardMaterial color={glassColor} metalness={0.58} roughness={0.07} envMapIntensity={3.2} />
      </mesh>

      {/* Outer face window overlay — outer edge of wing (visible from outside) */}
      <mesh position={[0, 0, extL/2+OFF]} renderOrder={3}>
        <planeGeometry args={[width-0.05, secH-0.05]} />{WM(tOuter)}
      </mesh>
      {/* Inner face hidden inside core — skip to avoid z-fight with core body */}

      {/* Left side face */}
      <mesh position={[width/2+OFF, 0, (extL/2-GAP/2)/2]} rotation={[0, Math.PI/2,0]} renderOrder={3}>
        <planeGeometry args={[length*0.9, secH-0.05]} />{WM(tSideL)}
      </mesh>
      {/* Right side face */}
      <mesh position={[-(width/2+OFF), 0, (extL/2-GAP/2)/2]} rotation={[0,-Math.PI/2,0]} renderOrder={3}>
        <planeGeometry args={[length*0.9, secH-0.05]} />{WM(tSideR)}
      </mesh>

      {/* Vertical corner fins — outer 4 edges (not inner, those are inside core) */}
      {([[1, 1],[-1, 1]] as [number,number][]).map(([sx,sz],i)=>(
        <mesh key={i} position={[sx*(width/2+0.03), 0, sz*(extL/2-GAP/2)+OFF]} castShadow>
          <boxGeometry args={[0.10, secH, 0.10]} />
          <primitive object={_alumMat} />
        </mesh>
      ))}
      {/* Outer edge fin */}
      <mesh position={[0, 0, extL/2+0.04]} castShadow>
        <boxGeometry args={[width+0.08, secH, 0.08]} />
        <primitive object={_alumMat} />
      </mesh>

      {/* Top coping */}
      <mesh position={[0, secH/2+0.11, 0]}>
        <boxGeometry args={[width+0.26, 0.22, extL-GAP+0.26]} />
        <primitive object={_alumMat} />
      </mesh>
    </group>
  );
}

// ─── TownHall ─────────────────────────────────────────────────────────────────
export function TownHall({ position, theme, cityMaxHeight, totalCommits, onClick }: Props) {
  const [px, ,pz] = position;

  const H       = Math.max(cityMaxHeight * 2.0, 36);
  const SPIRE_H = H * 0.14;
  const PINN_H  = H * 0.05;
  const night   = theme.isNight;
  const bright  = night ? 0.32 : 0.20;   // 0.20 day — clearly visible sky reflections

  const floors  = Math.max(20, Math.min(42, 20 + Math.floor(totalCommits/25)));

  // ── Dimensions ────────────────────────────────────────────────────────────
  // Ring-1 reserved zone: nearest building at 2×CELL_SIZE = 30 units from centre.
  // Nearest road edge: ~20 units. Keep ALL Town Hall geometry under 11 units radius.
  const CB = Math.min(H * 0.052, 2.2);   // core base radius   — was 0.074 / 4.0
  const WL = Math.min(H * 0.142, 6.5);   // wing base length   — was 0.192 / 9.1
  const WW = Math.min(H * 0.060, 2.6);   // wing width         — was 0.077 / 3.8
  // Max horizontal footprint: CB + WL = 2.2 + 6.5 = 8.7 units (< 20 units road edge) ✓

  const glassColor = useMemo(() => {
    const c = new THREE.Color(night ? '#1A3A5C' : '#2E5880');
    c.lerp(new THREE.Color(theme.buildingTint), 0.07);
    return '#' + c.getHexString();
  }, [night, theme.buildingTint]);

  // ── Section table: [yFrac, hFrac, coreR, wing0, wing1, wing2] ────────────
  const SEC: [number,number,number, number,number,number][] = [
    [0.00,0.08, CB,       WL,       WL*.92,  WL*.84],
    [0.08,0.08, CB*.93,   WL*.90,   WL*.84,  WL*.76],
    [0.16,0.09, CB*.86,   WL*.80,   WL*.74,  WL*.60],
    [0.25,0.09, CB*.80,   WL*.70,   WL*.64,  WL*.44],
    [0.34,0.09, CB*.74,   WL*.60,   WL*.54,  0],
    [0.43,0.09, CB*.68,   WL*.50,   WL*.44,  0],
    [0.52,0.08, CB*.62,   WL*.40,   WL*.32,  0],
    [0.60,0.08, CB*.56,   WL*.28,   0,       0],
    [0.68,0.08, CB*.50,   WL*.18,   0,       0],
    [0.76,0.08, CB*.42,   0,        0,       0],
    [0.84,0.08, CB*.34,   0,        0,       0],
    [0.92,0.08, CB*.25,   0,        0,       0],
  ];
  // Wing angles aligned with 12-sided core face centers (0°, 120°, 240°)
  const WA = [0, (2*Math.PI)/3, (4*Math.PI)/3];

  const beaconRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (!beaconRef.current) return;
    const m = beaconRef.current.material as THREE.MeshStandardMaterial;
    m.emissiveIntensity = night ? Math.max(0, 0.9+Math.sin(clock.getElapsedTime()*1.6)*0.65) : 0;
  });

  const handleClick = useCallback((e: THREE.Event) => {
    // @ts-expect-error stopPropagation
    e.stopPropagation();
    document.body.style.cursor = 'default';
    onClick();
  }, [onClick]);

  return (
    <group
      position={[px,0,pz]}
      onClick={handleClick}
      onPointerOver={() => { document.body.style.cursor='pointer'; }}
      onPointerOut={()  => { document.body.style.cursor='default'; }}
    >
      {/* ════ PLAZA ════ */}
      <mesh rotation={[-Math.PI/2,0,0]} position={[0,0.02,0]} receiveShadow>
        <circleGeometry args={[11,40]} />  {/* fits within ring-1 reserved zone */}
        <meshStandardMaterial color={night?'#181E24':'#8E8E88'} roughness={0.95} />
      </mesh>
      <mesh rotation={[-Math.PI/2,0,0]} position={[0,0.03,0]}>
        <circleGeometry args={[8,32]} />
        <meshStandardMaterial color={night?'#20282E':'#AEACA0'} roughness={0.90} />
      </mesh>
      {[1,3,5].map(i => {
        const a=(i/6)*Math.PI*2;
        return <mesh key={i} rotation={[-Math.PI/2,0,a]} position={[Math.sin(a)*5.5,0.04,Math.cos(a)*5.5]}>
          <planeGeometry args={[1.4,7]} />
          <meshStandardMaterial color={night?'#1C2428':'#A09888'} roughness={0.9} />
        </mesh>;
      })}
      {/* Pool */}
      <mesh rotation={[-Math.PI/2,0,0]} position={[0,0.055,0]}>
        <circleGeometry args={[2.5,28]} />
        <meshStandardMaterial color="#1E3850" metalness={0.95} roughness={0.03} transparent opacity={0.80} />
      </mesh>
      <mesh rotation={[-Math.PI/2,0,0]} position={[0,0.056,0]}>
        <ringGeometry args={[2.3,2.5,28]} />
        <meshStandardMaterial color={night?'#2E3A48':'#6880A0'} roughness={0.75} />
      </mesh>
      {/* Palms (6, closer to building) */}
      {Array.from({length:6},(_,i) => {
        const a=(i/6)*Math.PI*2, r=6.5;
        return <group key={i} position={[Math.sin(a)*r,0,Math.cos(a)*r]}>
          <mesh position={[0,1.4,0]} castShadow>
            <cylinderGeometry args={[0.11,0.16,2.8,7]} />
            <meshStandardMaterial color="#5A4028" roughness={1} />
          </mesh>
          <mesh position={[0,3.0,0]} castShadow>
            <sphereGeometry args={[0.95,8,7]} />
            <meshStandardMaterial color={night?'#1A5020':'#276830'} roughness={0.9} />
          </mesh>
        </group>;
      })}
      {/* Accent ring */}
      <mesh rotation={[-Math.PI/2,0,0]} position={[0,0.04,0]}>
        <ringGeometry args={[7.8,8.3,56]} />
        <meshBasicMaterial color={theme.accentColor} transparent opacity={0.16} depthWrite={false} />
      </mesh>

      {/* ════ BASE PLATFORM (reduced with new CB) ════ */}
      <mesh position={[0,0.50,0]} castShadow receiveShadow>
        <cylinderGeometry args={[CB*1.60,CB*1.90,1.0,12]} />
        <meshStandardMaterial color={night?'#141E28':'#2A3A4A'} metalness={0.4} roughness={0.5} />
      </mesh>
      <mesh position={[0,1.05,0]} castShadow>
        <cylinderGeometry args={[CB*1.42,CB*1.60,0.6,12]} />
        <primitive object={_alumMat} />
      </mesh>

      {/* ════ TOWER SECTIONS ════ */}
      {SEC.map(([yFrac,hFrac,coreR,w0,w1,w2], si) => {
        const yBase  = yFrac * H + 1.4;
        const secH   = hFrac * H;
        const yCentre = yBase + secH / 2;
        const nextR  = si<SEC.length-1 ? SEC[si+1][2] : coreR * 0.80;
        const wingW  = Math.max(0.6, WW * (1 - si*0.07));
        const fW     = coreR * Math.PI / 6 * 1.95;  // approx 12-face face width

        const tCore  = faceTex(fW, secH, night, bright, si*7+10);

        return (
          <group key={si}>
            {/* ── 12-sided core (more circular, smaller gaps with wings) ── */}
            {/* Rotation π/12 aligns a face toward 0° (wing 0 direction) */}
            <group rotation={[0, Math.PI/12, 0]}>
              <mesh position={[0,yCentre,0]} castShadow receiveShadow>
                <cylinderGeometry args={[nextR, coreR, secH, 12]} />
                <meshStandardMaterial color={glassColor} metalness={0.58} roughness={0.07} envMapIntensity={3.2} />
              </mesh>
              {/* Face window overlays — 12 faces */}
              {Array.from({length:12},(_,fi) => {
                const a   = (fi/12)*Math.PI*2;
                const rm  = (coreR+nextR)/2 + 0.03;
                const fw  = Math.max(0.4, fW - 0.1);
                return <mesh key={fi}
                  position={[Math.sin(a)*rm, yCentre, Math.cos(a)*rm]}
                  rotation={[0,-a,0]} renderOrder={3}
                >
                  <planeGeometry args={[fw, secH-0.1]} />{WM(tCore)}
                </mesh>;
              })}
              {/* Vertical fins at 12 corners */}
              {Array.from({length:12},(_,fi) => {
                const a = (fi/12)*Math.PI*2 + Math.PI/12;  // vertices between faces
                return <mesh key={fi}
                  position={[Math.sin(a)*coreR, yCentre, Math.cos(a)*coreR]}
                  castShadow
                >
                  <boxGeometry args={[0.09, secH, 0.09]} />
                  <primitive object={_alumMat} />
                </mesh>;
              })}
            </group>

            {/* Setback coping ring */}
            {si>0 && (
              <mesh position={[0, yBase+0.01, 0]}>
                <cylinderGeometry args={[coreR+0.30, coreR+0.30, 0.22, 12]} />
                <primitive object={_alumMat} />
              </mesh>
            )}
            {/* Night terrace illumination */}
            {si>0 && night && (
              <mesh position={[0, yBase+0.13, 0]}>
                <cylinderGeometry args={[coreR+0.12, coreR+0.12, 0.07, 12]} />
                <meshStandardMaterial color="#A8C8E8" emissive="#A8C8E8" emissiveIntensity={0.42} roughness={0.4} />
              </mesh>
            )}

            {/* ── Wings with gap-filling inner overlap ── */}
            {[w0,w1,w2].map((wLen,wi) => {
              if (wLen < 1.0) return null;
              return <Wing key={wi}
                coreR={coreR} angleRad={WA[wi]}
                length={wLen} width={wingW} secH={secH} yBase={yBase}
                glassColor={glassColor} night={night} bright={bright} si={si*3+wi}
              />;
            })}
          </group>
        );
      })}

      {/* ════ PINNACLE ════ */}
      {(() => {
        const pY = H+1.4, pR = SEC[SEC.length-1][2]*0.82;
        return <>
          <mesh position={[0, pY+PINN_H*0.4, 0]} castShadow>
            <cylinderGeometry args={[pR*0.70, pR, PINN_H*0.80, 12]} />
            <meshStandardMaterial color={glassColor} metalness={0.58} roughness={0.07} envMapIntensity={3.2} />
          </mesh>
          <mesh position={[0,pY,0]}>
            <cylinderGeometry args={[pR+0.26,pR+0.26,0.22,12]} />
            <primitive object={_alumMat} />
          </mesh>
          {night && <mesh position={[0,pY+0.13,0]}>
            <cylinderGeometry args={[pR+0.1,pR+0.1,0.07,12]} />
            <meshStandardMaterial color="#A8C8E8" emissive="#A8C8E8" emissiveIntensity={0.48} roughness={0.4} />
          </mesh>}
        </>;
      })()}

      {/* ════ SPIRE ════ */}
      {(() => {
        const sb = H+1.4+PINN_H;
        const r0 = SEC[SEC.length-1][2]*0.60;
        const s1=SPIRE_H*0.42, s2=SPIRE_H*0.42, s3=SPIRE_H*0.16;
        return <>
          <mesh position={[0,sb+s1/2,0]} castShadow>
            <cylinderGeometry args={[0.24,r0,s1,10]} />
            <primitive object={_alumMat} />
          </mesh>
          <mesh position={[0,sb+s1+s2/2,0]}>
            <cylinderGeometry args={[0.07,0.24,s2,8]} />
            <meshStandardMaterial color="#C4D4DC" metalness={0.90} roughness={0.08} />
          </mesh>
          <mesh position={[0,sb+s1+s2+s3/2,0]}>
            <coneGeometry args={[0.07,s3,7]} />
            <meshStandardMaterial color="#D8E8EE" metalness={0.95} roughness={0.04} />
          </mesh>
          <mesh ref={beaconRef} position={[0,sb+s1+s2+s3,0]}>
            <sphereGeometry args={[0.11,10,8]} />
            <meshStandardMaterial color="#FF3030" emissive="#FF2020" emissiveIntensity={0} />
          </mesh>
          {night && <pointLight position={[0,sb+s1+s2+s3,0]} color="#FF3030" intensity={3} distance={15} decay={2} />}
        </>;
      })()}

      {/* ════ NIGHT WASH LIGHTS ════ */}
      {night && <>
        <spotLight position={[0,2,CB*3]} color="#A0C8E8" intensity={5} angle={0.26} penumbra={0.75} distance={H*1.1} castShadow={false} />
        <spotLight position={[CB*2.5,-1,-CB*1.5]} color="#8AB4D0" intensity={3.5} angle={0.34} penumbra={0.80} distance={H} castShadow={false} />
        <spotLight position={[-CB*2.5,-1,-CB*1.5]} color="#90B8D8" intensity={3.0} angle={0.34} penumbra={0.80} distance={H} castShadow={false} />
      </>}
    </group>
  );
}
