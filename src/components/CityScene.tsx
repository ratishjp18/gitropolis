import { useRef, useEffect, useLayoutEffect, Suspense, useCallback, useMemo } from 'react';
import type { RefObject } from 'react';
import { Canvas, useThree, useFrame } from '@react-three/fiber';
import { OrbitControls, AdaptiveDpr } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useCityStore } from '../store/store';
import type { CityViewMode } from '../store/store';
import { liveCamera } from '../lib/liveCamera';
import { CityEnvironment } from './city/CityEnvironment';
import { Ground } from './city/Ground';
import { Building } from './city/Building';
import { Trees } from './city/Trees';
import { Streetlights } from './city/Streetlights';
import { Vehicles } from './city/Vehicles';
import { TrafficSignals } from './city/TrafficSignals';
import { Weather } from './city/Weather';
import { TownHall } from './city/TownHall';
import { CELL_SIZE } from '../lib/cityGenerator';
import type { BuildingData, CityLayout, Theme } from '../types';

// ─── Camera tracker (feeds mini-map + store) ─────────────────────────────────

function CameraTracker() {
  const setCameraPos   = useCityStore(s => s.setCameraPos);
  const setCameraAngle = useCityStore(s => s.setCameraAngle);
  const tick = useRef(0);
  const dir  = useRef(new THREE.Vector3());
  useFrame(({ camera }) => {
    // Write to liveCamera EVERY frame — minimap reads this directly at 60 fps
    camera.getWorldDirection(dir.current);
    liveCamera.x     = camera.position.x;
    liveCamera.y     = camera.position.y;
    liveCamera.z     = camera.position.z;
    liveCamera.angle = Math.atan2(dir.current.x, dir.current.z);

    // Also push to React store every 8 frames (other consumers: Toolbar, etc.)
    tick.current++;
    if (tick.current % 8 === 0) {
      setCameraPos([camera.position.x, camera.position.y, camera.position.z]);
      setCameraAngle(liveCamera.angle);
    }
  });
  return null;
}

// ─── Zoom controller (driven by +/− overlay buttons) ─────────────────────────

function ZoomController() {
  const zoomDir = useCityStore(s => s.zoomDir);
  const { camera } = useThree();
  const orbitTarget = new THREE.Vector3(0, 2, 0); // must match OrbitControls target

  useFrame(() => {
    if (!zoomDir) return;
    const dir = camera.position.clone().sub(orbitTarget);
    const factor = zoomDir === 'in' ? 0.94 : 1.06;  // 6 % step per frame while held
    const newDist = Math.min(Math.max(dir.length() * factor, 8), 280);
    camera.position.copy(orbitTarget.clone().add(dir.normalize().multiplyScalar(newDist)));
  });

  return null;
}

// ─── Fly-to controller ────────────────────────────────────────────────────────

function FlyToController({ target, rawTarget, controlsRef }: {
  target: [number, number, number] | null;
  rawTarget: [number, number, number] | null;
  controlsRef: RefObject<OrbitControlsImpl>;
}) {
  const { camera } = useThree();
  const destPos = useRef<THREE.Vector3 | null>(null);

  // Cancel fly-to the instant the user touches the controls
  useEffect(() => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    const cancel = () => { destPos.current = null; };
    ctrl.addEventListener('start', cancel);
    return () => ctrl.removeEventListener('start', cancel);
  }, [controlsRef]);

  useEffect(() => {
    if (!target) return;
    destPos.current = new THREE.Vector3(...target).add(new THREE.Vector3(10, 14, 18));
    // Point controls at the building once — drei's own useFrame handles damping from here
    if (controlsRef.current) {
      controlsRef.current.target.set(target[0], 2, target[2]);
    }
  }, [target]); // eslint-disable-line

  useEffect(() => {
    if (!rawTarget) return;
    destPos.current = new THREE.Vector3(...rawTarget);
    // Don't redirect look-at for street-view restores
  }, [rawTarget]);

  useFrame(() => {
    if (!destPos.current) return;
    camera.position.lerp(destPos.current, 0.07);
    if (camera.position.distanceTo(destPos.current) < 0.5) destPos.current = null;
  });

  return null;
}

// ─── Cinematic flyover ────────────────────────────────────────────────────────

interface FlyoverProps { layout: CityLayout; onComplete: () => void }

function CinematicFlyover({ layout, onComplete }: FlyoverProps) {
  const { camera } = useThree();
  const t = useRef(0);
  const DURATION = 28; // seconds

  const { path, targets } = useMemo(() => {
    const r = layout.bounds.radius;
    const pts: THREE.Vector3[] = [
      new THREE.Vector3(r * 1.1, r * 1.0, r * 1.2),
      new THREE.Vector3(r * 0.4, r * 0.6, r * 0.8),
      new THREE.Vector3(0, r * 0.3, r * 0.5),
      new THREE.Vector3(-r * 0.5, r * 0.2, r * 0.2),
      new THREE.Vector3(-r * 0.8, r * 0.5, -r * 0.3),
      new THREE.Vector3(-r * 0.3, r * 0.8, -r * 0.9),
      new THREE.Vector3(r * 0.6, r * 1.1, -r * 0.7),
      new THREE.Vector3(r * 1.1, r * 1.0, r * 1.2),
    ];
    const tgts: THREE.Vector3[] = [
      new THREE.Vector3(0, r * 0.1, 0),
      new THREE.Vector3(0, r * 0.05, 0),
      new THREE.Vector3(0, 2, 0),
      new THREE.Vector3(0, 2, 0),
      new THREE.Vector3(0, r * 0.1, 0),
      new THREE.Vector3(0, r * 0.1, 0),
      new THREE.Vector3(0, r * 0.2, 0),
      new THREE.Vector3(0, r * 0.1, 0),
    ];
    return {
      path: new THREE.CatmullRomCurve3(pts, true),
      targets: new THREE.CatmullRomCurve3(tgts, true),
    };
  }, [layout.bounds.radius]);

  useFrame((_, delta) => {
    t.current += delta / DURATION;
    if (t.current >= 1) { onComplete(); return; }
    const pos = path.getPoint(t.current);
    const tgt = targets.getPoint(t.current);
    camera.position.lerp(pos, 0.04);
    const lookTarget = new THREE.Vector3();
    camera.getWorldDirection(lookTarget);
    const desiredDir = tgt.clone().sub(camera.position).normalize();
    lookTarget.lerp(desiredDir, 0.03);
    camera.lookAt(camera.position.clone().add(lookTarget));
  });

  return null;
}

// ─── Street walker (keyboard movement + first-person mouse look) ─────────────

function StreetWalker({ active, controlsRef }: {
  active: boolean;
  controlsRef: React.RefObject<OrbitControlsImpl>;
}) {
  const { camera, gl } = useThree();
  const keys     = useRef<Set<string>>(new Set());
  const euler    = useRef(new THREE.Euler(0, 0, 0, 'YXZ'));
  const dragging = useRef(false);
  const fwd      = useRef(new THREE.Vector3());
  const right    = useRef(new THREE.Vector3());

  // ── On EXIT: snap camera to saved aerial position BEFORE OrbitControls
  //    re-enables. useLayoutEffect fires before the next RAF frame.
  //    Call controls.update() to overwrite the stale spherical state so drei's
  //    own enabled-change effect doesn't re-snap the camera back to street level.
  useLayoutEffect(() => {
    if (active) return;
    const pos = useCityStore.getState().streetEntryPos;
    if (pos) {
      camera.position.set(pos[0], pos[1], pos[2]);
    } else {
      camera.position.set(60, 70, 80);
    }
    camera.lookAt(0, 2, 0);
    if (controlsRef.current) {
      controlsRef.current.target.set(0, 2, 0);
      controlsRef.current.update(); // ← bake new spherical state now
    }
  }, [active]); // eslint-disable-line

  // ── Keyboard ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!active) return;
    // Seed euler from current camera angle so look starts where we're facing
    euler.current.setFromQuaternion(camera.quaternion);

    const onDown = (e: KeyboardEvent) => {
      keys.current.add(e.code);
      if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) e.preventDefault();
    };
    const onUp = (e: KeyboardEvent) => keys.current.delete(e.code);
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup',   onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup',   onUp);
      keys.current.clear();
    };
  }, [active]); // eslint-disable-line

  // ── Mouse look — window-level listeners bypass R3F's pointer capture ──────
  useEffect(() => {
    if (!active) return;
    const cv = gl.domElement;

    const onDown = (e: MouseEvent) => {
      if (e.button === 0) {
        dragging.current = true;
        cv.style.cursor = 'grabbing';
      }
    };
    const onUp = () => {
      dragging.current = false;
      cv.style.cursor = 'crosshair';
    };
    const onMove = (e: MouseEvent) => {
      if (!dragging.current) return;
      euler.current.y += e.movementX * 0.0025;  // inverted: drag right → look left
      euler.current.x -= e.movementY * 0.0025;
      // Clamp pitch: can't look straight up / flip
      euler.current.x = Math.max(-Math.PI / 2.4, Math.min(Math.PI / 2.4, euler.current.x));
      camera.quaternion.setFromEuler(euler.current);
    };

    // Attach to window so events don't get swallowed by R3F's canvas listeners
    window.addEventListener('mousedown', onDown);
    window.addEventListener('mouseup',   onUp);
    window.addEventListener('mousemove', onMove);
    cv.style.cursor = 'crosshair';

    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup',   onUp);
      window.removeEventListener('mousemove', onMove);
      cv.style.cursor = '';
      dragging.current = false;
    };
  }, [active]); // eslint-disable-line

  // ── Per-frame movement ────────────────────────────────────────────────────
  useFrame((_, delta) => {
    if (!active) return;

    const SPEED = 14 * delta;
    const UP    = new THREE.Vector3(0, 1, 0);

    camera.getWorldDirection(fwd.current);
    fwd.current.y = 0;
    fwd.current.normalize();
    right.current.crossVectors(fwd.current, UP).normalize();

    if (keys.current.has('ArrowUp')    || keys.current.has('KeyW')) camera.position.addScaledVector(fwd.current,    SPEED);
    if (keys.current.has('ArrowDown')  || keys.current.has('KeyS')) camera.position.addScaledVector(fwd.current,   -SPEED);
    if (keys.current.has('ArrowLeft')  || keys.current.has('KeyA')) camera.position.addScaledVector(right.current, -SPEED);
    if (keys.current.has('ArrowRight') || keys.current.has('KeyD')) camera.position.addScaledVector(right.current,  SPEED);

    camera.position.y = 1.9; // lock to street level
  });

  return null;
}

// ─── Ground click for street view ────────────────────────────────────────────

function StreetViewGround({ bounds }: { bounds: CityLayout['bounds'] }) {
  const { setViewMode, setRawCameraTarget, setStreetEntryPos, cameraPos, viewMode } = useCityStore();
  const size = Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ) + 30;

  // Mirror road-position logic from Ground.tsx
  const { hRoads, vRoads } = useMemo(() => {
    const { gridMinX, gridMaxX, gridMinZ, gridMaxZ, occupiedX, occupiedZ } = bounds;
    const occX = new Set(occupiedX), occZ = new Set(occupiedZ);
    const h: number[] = [], v: number[] = [];
    for (let gx = gridMinX; gx < gridMaxX; gx++)
      if (occX.has(gx) || occX.has(gx + 1)) h.push((gx + 0.5) * CELL_SIZE);
    for (let gz = gridMinZ; gz < gridMaxZ; gz++)
      if (occZ.has(gz) || occZ.has(gz + 1)) v.push((gz + 0.5) * CELL_SIZE);
    return { hRoads: h, vRoads: v };
  }, [bounds]);

  const ROAD_HALF = 2.5;

  const isOnRoad = (px: number, pz: number) =>
    hRoads.some(rx => Math.abs(px - rx) < ROAD_HALF) ||
    vRoads.some(rz => Math.abs(pz - rz) < ROAD_HALF);

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.1, 0]}
      onClick={(e) => {
        e.stopPropagation();
        const p = e.point;
        // Only walk when already in street mode — entering is toolbar-only
        if (viewMode !== 'street') return;
        setRawCameraTarget([p.x, 1.9, p.z]);
      }}
      onPointerMove={(e) => {
        if (viewMode !== 'street') { document.body.style.cursor = 'default'; return; }
        document.body.style.cursor = 'crosshair';
      }}
      onPointerLeave={() => { document.body.style.cursor = 'default'; }}
    >
      <planeGeometry args={[size, size]} />
      <meshBasicMaterial transparent opacity={0} />
    </mesh>
  );
}

// ─── Buildings layer ──────────────────────────────────────────────────────────

function CityBuildings({ layout, theme }: { layout: CityLayout; theme: Theme }) {
  const selectedBuilding  = useCityStore(s => s.selectedBuilding);
  const searchQuery       = useCityStore(s => s.searchQuery);
  const highlightLanguage = useCityStore(s => s.highlightLanguage);
  const selectBuilding    = useCityStore(s => s.selectBuilding);
  const hoverBuilding     = useCityStore(s => s.hoverBuilding);
  const setShowTownHall   = useCityStore(s => s.setShowTownHall);
  const handleHover = useCallback((b: BuildingData | null) => hoverBuilding(b), [hoverBuilding]);
  const handleClick = useCallback((b: BuildingData) => selectBuilding(b), [selectBuilding]);

  return (
    <group>
      {layout.buildings.map(b => {
        // Landmark → Town Hall
        if (b.isLandmark) {
          const maxH = Math.max(...layout.buildings.filter(b2 => !b2.isLandmark).map(b2 => b2.height), 10);
          return (
            <TownHall
              key={b.id}
              position={b.position}
              theme={theme}
              cityMaxHeight={maxH}
              totalCommits={layout.stats.totalCommits}
              onClick={() => setShowTownHall(true)}
            />
          );
        }
        const searchMatch = searchQuery.length > 1 && b.repo.name.toLowerCase().includes(searchQuery.toLowerCase());
        const langMatch   = highlightLanguage !== null && b.repo.language === highlightLanguage;
        const isActive    = searchMatch || langMatch;
        const isDimmed    = (searchQuery.length > 1 || highlightLanguage !== null) && !isActive && selectedBuilding?.id !== b.id;
        return (
          <Building
            key={b.id} data={b} theme={theme}
            isSelected={selectedBuilding?.id === b.id}
            isHighlighted={isActive}
            isDimmed={isDimmed}
            onHover={handleHover}
            onClick={handleClick}
          />
        );
      })}
    </group>
  );
}

// ─── Full scene ───────────────────────────────────────────────────────────────

interface SceneProps { layout: CityLayout; theme: Theme; isPrimary: boolean }

function Scene({ layout, theme, isPrimary }: SceneProps) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { cameraTarget, rawCameraTarget, viewMode, setViewMode, weather, cameraReset, clearCameraReset, panMode } = useCityStore();
  const { camera } = useThree();

  // Write OrbitControls target to liveCamera every frame so the minimap
  // can centre on the ground focus point rather than the camera's aerial position
  useFrame(() => {
    if (controlsRef.current) {
      liveCamera.targetX = controlsRef.current.target.x;
      liveCamera.targetZ = controlsRef.current.target.z;
    }
  });

  useEffect(() => {
    const r = layout.bounds.radius;
    camera.position.set(r * 0.75, r * 0.85, r * 1.05);
    camera.lookAt(0, 2, 0);
  }, [layout.bounds.radius]); // eslint-disable-line

  useEffect(() => {
    if (!cameraReset) return;
    const r = layout.bounds.radius;
    camera.position.set(r * 0.75, r * 0.85, r * 1.05);
    camera.lookAt(0, 2, 0);
    if (controlsRef.current) { controlsRef.current.target.set(0, 2, 0); controlsRef.current.update(); }
    clearCameraReset();
    if (viewMode === 'street') setViewMode('orbital');
  }, [cameraReset]); // eslint-disable-line

  // OrbitControls settings per view mode
  const controlsProps = viewMode === 'street'
    ? { minDistance: 0.1, maxDistance: 15, minPolarAngle: 0.05, maxPolarAngle: Math.PI - 0.05,
        enablePan: false, enableRotate: false, enableZoom: false }
    : { minDistance: 8, maxDistance: 280, minPolarAngle: 0, maxPolarAngle: Math.PI * 0.95, enablePan: true };

  // Mouse-button layout: pan mode swaps LEFT from rotate → pan
  const mouseButtons = panMode
    ? { LEFT: THREE.MOUSE.PAN,    MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE }
    : { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN   };

  return (
    <>
      <CityEnvironment theme={theme} />
      <CameraTracker />
      <ZoomController />
      <FlyToController target={isPrimary ? cameraTarget : null} rawTarget={isPrimary ? rawCameraTarget : null} controlsRef={controlsRef} />

      {isPrimary && viewMode === 'flyover' && (
        <CinematicFlyover layout={layout} onComplete={() => setViewMode('orbital')} />
      )}

      <Ground theme={theme} bounds={layout.bounds} weather={weather} />
      {isPrimary && <StreetViewGround bounds={layout.bounds} />}
      <Trees        trees={layout.trees}             theme={theme} />
      <Streetlights lights={layout.streetlights}    theme={theme} />
      <Vehicles     vehicles={layout.vehicles}      bounds={layout.bounds} />
      <TrafficSignals signals={layout.trafficSignals} theme={theme} />
      <Weather weather={weather} />
      <CityBuildings layout={layout} theme={theme} />

      {isPrimary && <StreetWalker active={viewMode === 'street'} controlsRef={controlsRef} />}

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enabled={viewMode !== 'flyover' && viewMode !== 'street'}
        enableDamping
        dampingFactor={0.07}
        target={[0, viewMode === 'street' ? 1.5 : 2, 0]}
        mouseButtons={mouseButtons}
        {...controlsProps}
      />

      <EffectComposer multisampling={0}>
        <Bloom intensity={theme.bloom.intensity} radius={theme.bloom.radius}
          luminanceThreshold={theme.bloom.threshold} luminanceSmoothing={0.025} />
        <Vignette eskil={false} offset={0.28} darkness={0.5} />
      </EffectComposer>

      <AdaptiveDpr pixelated />
    </>
  );
}

// ─── Exported canvas ─────────────────────────────────────────────────────────

interface Props {
  layout: CityLayout;
  theme: Theme;
  isPrimary?: boolean;
  style?: React.CSSProperties;
}

export function CityScene({ layout, theme, isPrimary = true, style }: Props) {
  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      gl={{
        antialias: false,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: theme.isNight ? 0.95 : 1.35,
        outputColorSpace: THREE.SRGBColorSpace,
        powerPreference: 'high-performance',
      }}
      camera={{ fov: 52, near: 0.5, far: 500 }}
      style={{ background: theme.sky, ...style }}
      performance={{ min: 0.4 }}
    >
      <Suspense fallback={null}>
        <Scene layout={layout} theme={theme} isPrimary={isPrimary} />
      </Suspense>
    </Canvas>
  );
}
