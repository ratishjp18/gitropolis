import { useRef, useMemo, useState, useCallback } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { BuildingData, Theme, RoofType } from '../../types';

interface Props {
  data: BuildingData;
  theme: Theme;
  isSelected: boolean;
  isHighlighted: boolean;
  onHover: (b: BuildingData | null) => void;
  onClick: (b: BuildingData) => void;
}

function makeWindowTexture(
  brightness: number,
  windowColor: string,
  faceColor: string,
  rng: () => number,
): THREE.CanvasTexture {
  const W = 128, H = 256;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = faceColor;
  ctx.fillRect(0, 0, W, H);

  const cols = 6, rows = 14;
  const cw = W / cols, rh = H / rows;
  const ww = cw * 0.52, wh = rh * 0.6;

  const r = parseInt(windowColor.slice(1, 3), 16);
  const g = parseInt(windowColor.slice(3, 5), 16);
  const b = parseInt(windowColor.slice(5, 7), 16);

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      if (rng() < brightness) {
        const br = 0.6 + rng() * 0.4;
        const alpha = Math.round((0.7 + rng() * 0.3) * 255).toString(16).padStart(2, '0');
        ctx.fillStyle = `#${Math.round(r * br).toString(16).padStart(2, '0')}${Math.round(g * br).toString(16).padStart(2, '0')}${Math.round(b * br).toString(16).padStart(2, '0')}${alpha}`;
        ctx.fillRect(col * cw + (cw - ww) / 2, row * rh + (rh - wh) / 2, ww, wh);
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function Roof({ type, w, d, h, color }: { type: RoofType; w: number; d: number; h: number; color: string }) {
  const mat = <meshStandardMaterial color={color} metalness={0.4} roughness={0.6} />;
  switch (type) {
    case 'pointed':
      return (
        <mesh position={[0, h + 1.0, 0]} castShadow>
          <coneGeometry args={[Math.min(w, d) * 0.42, 2.2, 4]} />
          {mat}
        </mesh>
      );
    case 'dome':
      return (
        <mesh position={[0, h + 0.3, 0]} castShadow>
          <sphereGeometry args={[Math.min(w, d) * 0.38, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
          {mat}
        </mesh>
      );
    case 'stepped':
      return (
        <group>
          <mesh position={[0, h + 0.4, 0]} castShadow>
            <boxGeometry args={[w * 0.8, 0.8, d * 0.8]} />
            {mat}
          </mesh>
          <mesh position={[0, h + 1.1, 0]} castShadow>
            <boxGeometry args={[w * 0.5, 0.6, d * 0.5]} />
            {mat}
          </mesh>
          <mesh position={[0, h + 1.65, 0]} castShadow>
            <boxGeometry args={[w * 0.3, 0.5, d * 0.3]} />
            {mat}
          </mesh>
        </group>
      );
    case 'modern':
      return (
        <group>
          <mesh position={[0, h + 0.15, 0]} castShadow>
            <boxGeometry args={[w + 0.3, 0.3, d + 0.3]} />
            {mat}
          </mesh>
          <mesh position={[w * 0.3, h + 1.5, 0]} castShadow>
            <boxGeometry args={[0.25, 3.0, 0.25]} />
            <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.4} />
          </mesh>
        </group>
      );
    case 'industrial':
      return (
        <group>
          <mesh position={[0, h + 0.15, 0]} castShadow>
            <boxGeometry args={[w + 0.2, 0.3, d + 0.2]} />
            {mat}
          </mesh>
          <mesh position={[-w * 0.25, h + 0.9, 0]} castShadow>
            <cylinderGeometry args={[0.3, 0.3, 1.5, 8]} />
            <meshStandardMaterial color="#2a2a2a" />
          </mesh>
          <mesh position={[w * 0.25, h + 1.0, d * 0.1]} castShadow>
            <cylinderGeometry args={[0.2, 0.2, 2.0, 8]} />
            <meshStandardMaterial color="#222222" />
          </mesh>
        </group>
      );
    default: // flat
      return (
        <mesh position={[0, h + 0.15, 0]} castShadow>
          <boxGeometry args={[w + 0.2, 0.3, d + 0.2]} />
          {mat}
        </mesh>
      );
  }
}

function LandmarkCrown({ y, color }: { y: number; color: string }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (ref.current) {
      ref.current.rotation.y = clock.getElapsedTime() * 0.6;
      ref.current.position.y = y + 1.5 + Math.sin(clock.getElapsedTime() * 1.2) * 0.3;
    }
  });
  return (
    <mesh ref={ref} position={[0, y + 1.5, 0]}>
      <octahedronGeometry args={[0.6, 0]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.5} />
    </mesh>
  );
}

export function Building({ data, theme, isSelected, isHighlighted, onHover, onClick }: Props) {
  const [hovered, setHovered] = useState(false);
  const groupRef = useRef<THREE.Group>(null);

  // Deterministic RNG per building (texture is consistent)
  const seed = data.repo.id;
  const rng = useMemo(() => {
    let s = seed >>> 0;
    return () => {
      s += 0x6d2b79f5;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }, [seed]);

  const windowTex = useMemo(() => {
    const brightness = data.windowBrightness * theme.windowMultiplier;
    return makeWindowTexture(brightness, data.windowColor, data.baseColor, rng);
  }, [data.id, theme.id]); // eslint-disable-line

  // Tinted body color
  const bodyColor = useMemo(() => {
    const base = new THREE.Color(data.baseColor);
    const tint = new THREE.Color(theme.buildingTint);
    base.lerp(tint, theme.buildingTintStrength);
    return '#' + base.getHexString();
  }, [data.baseColor, theme.buildingTint, theme.buildingTintStrength]);

  const emissiveColor = useMemo(() => {
    if (isSelected) return '#ffffff';
    if (hovered || isHighlighted) return data.style.accentColor;
    return '#000000';
  }, [isSelected, hovered, isHighlighted, data.style.accentColor]);

  const emissiveIntensity = isSelected ? 0.25 : (hovered || isHighlighted) ? 0.15 : 0;

  // Hover scale pulse
  useFrame(() => {
    if (groupRef.current) {
      const target = (hovered || isSelected) ? 1.025 : 1.0;
      groupRef.current.scale.y += (target - groupRef.current.scale.y) * 0.12;
    }
  });

  const handlePointerOver = useCallback((e: THREE.Event) => {
    // @ts-expect-error stopPropagation exists on pointer events
    e.stopPropagation();
    setHovered(true);
    onHover(data);
    document.body.style.cursor = 'pointer';
  }, [data, onHover]);

  const handlePointerOut = useCallback(() => {
    setHovered(false);
    onHover(null);
    document.body.style.cursor = 'default';
  }, [onHover]);

  const handleClick = useCallback((e: THREE.Event) => {
    // @ts-expect-error stopPropagation exists on pointer events
    e.stopPropagation();
    onClick(data);
  }, [data, onClick]);

  const { width: w, depth: d, height: h, position } = data;
  const halfH = h / 2;

  return (
    <group ref={groupRef} position={position}>
      {/* Main body */}
      <mesh
        position={[0, halfH, 0]}
        castShadow receiveShadow
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
        onClick={handleClick}
      >
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial
          color={bodyColor}
          metalness={data.style.metalness}
          roughness={data.style.roughness}
          emissive={emissiveColor}
          emissiveIntensity={emissiveIntensity}
        />
      </mesh>

      {/* Front windows */}
      <mesh position={[0, halfH, d / 2 + 0.01]}>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial map={windowTex} transparent />
      </mesh>
      {/* Back windows */}
      <mesh position={[0, halfH, -d / 2 - 0.01]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial map={windowTex} transparent />
      </mesh>
      {/* Left windows */}
      <mesh position={[-w / 2 - 0.01, halfH, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[d, h]} />
        <meshBasicMaterial map={windowTex} transparent />
      </mesh>
      {/* Right windows */}
      <mesh position={[w / 2 + 0.01, halfH, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[d, h]} />
        <meshBasicMaterial map={windowTex} transparent />
      </mesh>

      {/* Roof */}
      <Roof type={data.roofType} w={w} d={d} h={h} color={theme.roofColor} />

      {/* Landmark crystal */}
      {data.isLandmark && <LandmarkCrown y={h} color={theme.accentColor} />}

      {/* Selection ring */}
      {isSelected && (
        <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[Math.max(w, d) * 0.65, Math.max(w, d) * 0.75, 32]} />
          <meshBasicMaterial color={theme.accentColor} transparent opacity={0.8} side={THREE.DoubleSide} />
        </mesh>
      )}
    </group>
  );
}
