import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Theme } from '../../types';

interface Props { theme: Theme }

export function CityEnvironment({ theme }: Props) {
  const sunRef = useRef<THREE.DirectionalLight>(null);

  useFrame(({ clock }) => {
    if (sunRef.current && theme.isNight) {
      // Very subtle sun drift for living atmosphere
      const t = clock.getElapsedTime() * 0.02;
      sunRef.current.position.x = theme.sunPosition[0] + Math.sin(t) * 5;
    }
  });

  return (
    <>
      {/* Fog */}
      <fog attach="fog" args={[theme.fog, theme.fogNear, theme.fogFar]} />

      {/* Ambient */}
      <ambientLight color={theme.ambientColor} intensity={theme.ambientIntensity} />

      {/* Sun / Key light */}
      <directionalLight
        ref={sunRef}
        position={theme.sunPosition}
        color={theme.sunColor}
        intensity={theme.sunIntensity}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-near={1}
        shadow-camera-far={500}
        shadow-camera-left={-120}
        shadow-camera-right={120}
        shadow-camera-top={120}
        shadow-camera-bottom={-120}
        shadow-bias={-0.001}
      />

      {/* Fill light from below/opposite */}
      <directionalLight
        position={[-theme.sunPosition[0] * 0.5, -10, -theme.sunPosition[2] * 0.5]}
        color={theme.ambientColor}
        intensity={theme.ambientIntensity * 0.3}
      />

      {/* Stars for night themes */}
      {theme.isNight && <Stars />}
    </>
  );
}

function Stars() {
  const positions = new Float32Array(2000 * 3);
  for (let i = 0; i < 2000; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi   = Math.acos(2 * Math.random() - 1);
    const r     = 300 + Math.random() * 200;
    positions[i * 3]     = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = Math.abs(r * Math.cos(phi));
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#FFFFFF" size={0.6} sizeAttenuation opacity={0.7} transparent />
    </points>
  );
}
