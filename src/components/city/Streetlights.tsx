import { useMemo, useEffect } from 'react';
import * as THREE from 'three';
import type { StreetlightData, Theme } from '../../types';

interface Props { lights: StreetlightData[]; theme: Theme }

/** Warm sodium-vapour colour for night; invisible in daytime. */
function getLightColor(theme: Theme) {
  return theme.id === 'matrix' ? '#40FF70'
       : theme.id === 'neon-tokyo' ? '#FF60E8'
       : '#FFD890'; // warm amber sodium
}

function Streetlight({ data, theme, index }: { data: StreetlightData; theme: Theme; index: number }) {
  const [x, , z] = data.position;
  const lightColor = getLightColor(theme);
  // Only emit real point lights from every 4th lamp (performance)
  const hasPointLight = theme.isNight && index % 8 === 0;

  const glowTex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,0.5)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.15)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }, []);
  useEffect(() => () => glowTex.dispose(), [glowTex]);

  return (
    <group position={[x, 0, z]}>
      {/* Base pad */}
      <mesh position={[0, 0.1, 0]} receiveShadow>
        <cylinderGeometry args={[0.2, 0.25, 0.2, 8]} />
        <meshStandardMaterial color="#484844" roughness={0.9} />
      </mesh>
      {/* Tapered pole */}
      <mesh position={[0, 2.6, 0]} castShadow>
        <cylinderGeometry args={[0.045, 0.095, 5.0, 8]} />
        <meshStandardMaterial color="#404448" metalness={0.65} roughness={0.5} />
      </mesh>
      {/* Curved arm */}
      <mesh position={[0.52, 4.95, 0]} rotation={[0, 0, -Math.PI / 10]}>
        <cylinderGeometry args={[0.038, 0.042, 1.1, 7]} />
        <meshStandardMaterial color="#404448" metalness={0.65} roughness={0.5} />
      </mesh>
      {/* Cobra-head luminaire housing */}
      <mesh position={[1.05, 4.9, 0]}>
        <boxGeometry args={[0.52, 0.17, 0.28]} />
        <meshStandardMaterial color="#383C40" roughness={0.6} metalness={0.3} />
      </mesh>
      {/* Lens — emissive when night */}
      <mesh position={[1.05, 4.81, 0]}>
        <boxGeometry args={[0.42, 0.045, 0.21]} />
        <meshStandardMaterial
          color={lightColor}
          emissive={lightColor}
          emissiveIntensity={theme.isNight ? 2.8 : 0}
          roughness={0.1} metalness={0.1}
        />
      </mesh>
      {/* Ground pool glow — only every 6th lamp */}
      {theme.isNight && index % 6 === 0 && (
        <mesh position={[1.05, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[9, 9]} />
          <meshBasicMaterial
            map={glowTex}
            color={lightColor}
            transparent opacity={0.22}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      )}
      {/* One real point light every 8th lamp only */}
      {hasPointLight && (
        <pointLight
          position={[1.05, 4.6, 0]}
          color={lightColor}
          intensity={22}
          distance={12}
          decay={2}
        />
      )}
    </group>
  );
}

export function Streetlights({ lights, theme }: Props) {
  return (
    <group>
      {lights.slice(0, 200).map((l, i) => (
        <Streetlight key={l.id} data={l} theme={theme} index={i} />
      ))}
    </group>
  );
}
