import { useRef, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { WeatherMode } from '../../store/store';

// ─── Rain ─────────────────────────────────────────────────────────────────────

function Rain() {
  const COUNT  = 2200;
  const SPREAD = 160;
  const YMAX   = 55;

  const positions = useMemo(() => {
    const p = new Float32Array(COUNT * 6); // 2 verts per streak
    for (let i = 0; i < COUNT; i++) {
      const x = (Math.random() - 0.5) * SPREAD;
      const y = Math.random() * YMAX;
      const z = (Math.random() - 0.5) * SPREAD;
      p[i*6]   = x;      p[i*6+1] = y;      p[i*6+2] = z;
      p[i*6+3] = x+0.06; p[i*6+4] = y-1.1;  p[i*6+5] = z;
    }
    return p;
  }, []);

  const speeds = useMemo(() => {
    const s = new Float32Array(COUNT);
    for (let i = 0; i < COUNT; i++) s[i] = 0.38 + Math.random() * 0.42;
    return s;
  }, []);

  const geomRef = useRef<THREE.BufferGeometry>(null);

  useFrame(() => {
    for (let i = 0; i < COUNT; i++) {
      positions[i*6+1] -= speeds[i];
      positions[i*6+4] -= speeds[i];
      if (positions[i*6+4] < -1) {
        const x = (Math.random() - 0.5) * SPREAD;
        const z = (Math.random() - 0.5) * SPREAD;
        positions[i*6]   = x;      positions[i*6+1] = YMAX;
        positions[i*6+3] = x+0.06; positions[i*6+4] = YMAX - 1.1;
        positions[i*6+2] = z;      positions[i*6+5] = z;
      }
    }
    if (geomRef.current)
      (geomRef.current.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  });

  return (
    <lineSegments frustumCulled={false}>
      <bufferGeometry ref={geomRef}>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <lineBasicMaterial color="#9AC8E0" transparent opacity={0.38} depthWrite={false} fog={false} />
    </lineSegments>
  );
}

// ─── Snow ─────────────────────────────────────────────────────────────────────

function Snow() {
  const COUNT  = 1400;
  const SPREAD = 160;
  const YMAX   = 55;

  const { positions, offsets, speeds } = useMemo(() => {
    const positions = new Float32Array(COUNT * 3);
    const offsets   = new Float32Array(COUNT);
    const speeds    = new Float32Array(COUNT);
    for (let i = 0; i < COUNT; i++) {
      positions[i*3]   = (Math.random() - 0.5) * SPREAD;
      positions[i*3+1] = Math.random() * YMAX;
      positions[i*3+2] = (Math.random() - 0.5) * SPREAD;
      offsets[i]  = Math.random() * Math.PI * 2;
      speeds[i]   = 0.035 + Math.random() * 0.055;
    }
    return { positions, offsets, speeds };
  }, []);

  const geomRef = useRef<THREE.BufferGeometry>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    for (let i = 0; i < COUNT; i++) {
      positions[i*3]   += Math.sin(t * 0.45 + offsets[i]) * 0.018;
      positions[i*3+1] -= speeds[i];
      positions[i*3+2] += Math.cos(t * 0.35 + offsets[i]) * 0.012;
      if (positions[i*3+1] < -0.5) {
        positions[i*3]   = (Math.random() - 0.5) * SPREAD;
        positions[i*3+1] = YMAX;
        positions[i*3+2] = (Math.random() - 0.5) * SPREAD;
      }
    }
    if (geomRef.current)
      (geomRef.current.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  });

  return (
    <points frustumCulled={false}>
      <bufferGeometry ref={geomRef}>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.42} color="#E8F4FF" transparent opacity={0.80} depthWrite={false} fog={false} />
    </points>
  );
}

// ─── Dynamic fog controller ───────────────────────────────────────────────────

function FogController({ weather }: { weather: WeatherMode }) {
  const { scene } = useThree();

  useFrame(({ clock }) => {
    if (!scene.fog) return;
    const fog = scene.fog as THREE.Fog;
    const t = clock.elapsedTime;

    if (weather === 'rain') {
      fog.near = 35 + Math.sin(t * 0.09) * 12;
      fog.far  = 130 + Math.sin(t * 0.06) * 22;
    } else if (weather === 'snow') {
      fog.near = 25 + Math.sin(t * 0.07) * 10;
      fog.far  = 110 + Math.sin(t * 0.05) * 18;
    } else if (weather === 'fog') {
      fog.near = 10 + Math.sin(t * 0.11) * 14;
      fog.far  = 65 + Math.sin(t * 0.08) * 22;
    }
  });

  return null;
}

// ─── Puddle shimmer (rain ground reflection) ──────────────────────────────────

function Puddles() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.016, 0]}>
      <planeGeometry args={[200, 200]} />
      <meshStandardMaterial
        color="#6090B0"
        metalness={0.95}
        roughness={0.05}
        transparent
        opacity={0.18}
      />
    </mesh>
  );
}

// ─── Exported Weather ─────────────────────────────────────────────────────────

interface Props { weather: WeatherMode }

export function Weather({ weather }: Props) {
  if (weather === 'none') return null;
  return (
    <>
      <FogController weather={weather} />
      {weather === 'rain'  && <><Rain /><Puddles /></>}
      {weather === 'snow'  && <Snow />}
      {/* fog-only: just the FogController above is enough */}
    </>
  );
}
