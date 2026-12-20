import { useRef, useEffect, Suspense, useCallback } from 'react';
import { Canvas, useThree, useFrame } from '@react-three/fiber';
import { OrbitControls, AdaptiveDpr } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useCityStore } from '../store/store';
import { CityEnvironment } from './city/CityEnvironment';
import { Ground } from './city/Ground';
import { Building } from './city/Building';
import { Trees } from './city/Trees';
import { Streetlights } from './city/Streetlights';
import { Vehicles } from './city/Vehicles';
import type { BuildingData } from '../types';

// ─── Camera Controller ───────────────────────────────────────────────────────

function CameraController({ target }: { target: [number, number, number] | null }) {
  const { camera } = useThree();
  const targetRef = useRef<THREE.Vector3 | null>(null);

  useEffect(() => {
    if (target) targetRef.current = new THREE.Vector3(...target).add(new THREE.Vector3(10, 15, 20));
  }, [target]);

  useFrame(() => {
    if (!targetRef.current) return;
    camera.position.lerp(targetRef.current, 0.05);
    if (camera.position.distanceTo(targetRef.current) < 0.5) targetRef.current = null;
  });

  return null;
}

// ─── City Buildings Layer ─────────────────────────────────────────────────────

function CityBuildings() {
  const { cityLayout, theme, selectedBuilding, hoveredBuilding, searchQuery, selectBuilding, hoverBuilding } = useCityStore();
  if (!cityLayout) return null;

  const handleHover = useCallback((b: BuildingData | null) => hoverBuilding(b), [hoverBuilding]);
  const handleClick = useCallback((b: BuildingData) => selectBuilding(b), [selectBuilding]);

  return (
    <group>
      {cityLayout.buildings.map(b => {
        const isHighlighted = searchQuery.length > 0 &&
          b.repo.name.toLowerCase().includes(searchQuery.toLowerCase());
        return (
          <Building
            key={b.id}
            data={b}
            theme={theme}
            isSelected={selectedBuilding?.id === b.id}
            isHighlighted={isHighlighted}
            onHover={handleHover}
            onClick={handleClick}
          />
        );
      })}
    </group>
  );
}

// ─── Full Scene ───────────────────────────────────────────────────────────────

function Scene() {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { cityLayout, theme, cameraTarget } = useCityStore();

  // Set initial camera position based on city size
  const { camera } = useThree();
  useEffect(() => {
    if (cityLayout) {
      const r = cityLayout.bounds.radius;
      camera.position.set(r * 0.8, r * 0.9, r * 1.1);
      camera.lookAt(0, 0, 0);
    }
  }, [cityLayout?.bounds.radius]); // eslint-disable-line

  return (
    <>
      <CityEnvironment theme={theme} />
      <CameraController target={cameraTarget} />

      {cityLayout && (
        <>
          <Ground theme={theme} bounds={cityLayout.bounds} />
          <Trees trees={cityLayout.trees} theme={theme} />
          <Streetlights lights={cityLayout.streetlights} theme={theme} />
          <Vehicles vehicles={cityLayout.vehicles} bounds={cityLayout.bounds} />
          <CityBuildings />
        </>
      )}

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enableDamping
        dampingFactor={0.08}
        minDistance={8}
        maxDistance={300}
        maxPolarAngle={Math.PI / 2.1}
        target={[0, 2, 0]}
      />

      <EffectComposer>
        <Bloom
          intensity={theme.bloom.intensity}
          radius={theme.bloom.radius}
          luminanceThreshold={theme.bloom.threshold}
          luminanceSmoothing={0.025}
        />
        <Vignette eskil={false} offset={0.3} darkness={0.6} />
      </EffectComposer>

      <AdaptiveDpr pixelated />
    </>
  );
}

// ─── Exported Canvas ─────────────────────────────────────────────────────────

export function CityScene() {
  const { theme } = useCityStore();

  return (
    <Canvas
      shadows
      gl={{
        antialias: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: theme.isNight ? 1.0 : 1.4,
        outputColorSpace: THREE.SRGBColorSpace,
      }}
      camera={{ fov: 55, near: 0.5, far: 600 }}
      style={{ background: theme.sky }}
      performance={{ min: 0.5 }}
    >
      <Suspense fallback={null}>
        <Scene />
      </Suspense>
    </Canvas>
  );
}
