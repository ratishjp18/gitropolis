import { useRef, useEffect, Suspense, useCallback, useMemo } from 'react';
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

// ─── Constants for camera constraints ────────────────────────────────────────

const MIN_CAMERA_HEIGHT = 3;        // Minimum height above ground (aerial view)
const STREET_EYE_HEIGHT = 1.9;      // Eye level for street mode
const MIN_POLAR_ANGLE = 0.1;        // Prevent looking straight down
const MAX_POLAR_ANGLE = Math.PI / 2 - 0.08; // ~85° - prevents going below horizon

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

// ─── Camera height enforcer (prevents going below ground) ────────────────────

function CameraHeightEnforcer({ active }: { active: boolean }) {
  const { camera } = useThree();
  
  useFrame(() => {
    // Only enforce in orbital mode (street mode has its own height lock)
    if (!active) return;
    
    // Clamp camera height to minimum
    if (camera.position.y < MIN_CAMERA_HEIGHT) {
      camera.position.y = MIN_CAMERA_HEIGHT;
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
    const newPos = orbitTarget.clone().add(dir.normalize().multiplyScalar(newDist));
    
    // Enforce minimum camera height during zoom
    if (newPos.y < MIN_CAMERA_HEIGHT) {
      newPos.y = MIN_CAMERA_HEIGHT;
    }
    
    camera.position.copy(newPos);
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
    const dest = new THREE.Vector3(...target).add(new THREE.Vector3(10, 14, 18));
    // Enforce minimum camera height for fly-to destinations
    if (dest.y < MIN_CAMERA_HEIGHT) {
      dest.y = MIN_CAMERA_HEIGHT;
    }
    destPos.current = dest;
    // Point controls at the building once — drei's own useFrame handles damping from here
    if (controlsRef.current && controlsRef.current.target) {
      controlsRef.current.target.set(target[0], 2, target[2]);
    }
  }, [target]); // eslint-disable-line

  useEffect(() => {
    if (!rawTarget) return;
    const dest = new THREE.Vector3(...rawTarget);
    // Enforce minimum camera height (except for street mode which uses STREET_EYE_HEIGHT)
    if (dest.y > STREET_EYE_HEIGHT + 0.5 && dest.y < MIN_CAMERA_HEIGHT) {
      dest.y = MIN_CAMERA_HEIGHT;
    }
    destPos.current = dest;
    // Don't redirect look-at for street-view restores
  }, [rawTarget]);

  useFrame(() => {
    if (!destPos.current) return;
    camera.position.lerp(destPos.current, 0.07);
    if (camera.position.distanceTo(destPos.current) < 0.5) destPos.current = null;
  });

  return null;
}

// ─── Street walker (keyboard movement + first-person mouse look) ─────────────

function StreetWalker({ active, controlsRef, layout }: {
  active: boolean;
  controlsRef: React.RefObject<OrbitControlsImpl>;
  layout: CityLayout;
}) {
  const { camera, gl } = useThree();
  const keys     = useRef<Set<string>>(new Set());
  const euler    = useRef(new THREE.Euler(0, 0, 0, 'YXZ'));
  const dragging = useRef(false);
  const fwd      = useRef(new THREE.Vector3());
  const right    = useRef(new THREE.Vector3());
  const wasActive = useRef(false);

  // ── On EXIT: restore camera to saved aerial position ──────────────────────
  useEffect(() => {
    if (active) {
      wasActive.current = true;
      return;
    }
    if (!wasActive.current) return;
    wasActive.current = false;

    // Simple camera restoration - defer to next frame
    const frameId = requestAnimationFrame(() => {
      if (!camera) return; // Guard against unmounted component
      
      const r = layout.bounds.radius;
      const store = useCityStore.getState();
      const saved = store.streetEntryPos;
      
      // Use saved position or default - safely access saved array
      const x = (saved && saved[0]) ? saved[0] : r * 0.75;
      const y = (saved && saved[1]) ? Math.max(saved[1], 10) : r * 0.85;
      const z = (saved && saved[2]) ? saved[2] : r * 1.05;
      
      camera.position.set(x, y, z);
      camera.quaternion.set(0, 0, 0, 1);
      camera.up.set(0, 1, 0);
      camera.lookAt(0, 2, 0);
      camera.updateProjectionMatrix();
      
      if (controlsRef.current?.target) {
        controlsRef.current.target.set(0, 2, 0);
        controlsRef.current.update();
      }
    });
    
    return () => cancelAnimationFrame(frameId);
  }, [active, camera, controlsRef, layout.bounds.radius]);

  // ── On ENTER: reset camera to look forward horizontally ───────────────────
  useEffect(() => {
    if (!active) return;
    
    // Reset euler to look forward (horizontal, no pitch)
    euler.current.set(0, 0, 0, 'YXZ');
    camera.quaternion.setFromEuler(euler.current);
    camera.up.set(0, 1, 0);
  }, [active, camera]);

  // ── Keyboard ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!active) return;

    const onDown = (e: KeyboardEvent) => {
      keys.current.add(e.code);
      if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) e.preventDefault();
      
      // Allow Escape to exit street mode
      if (e.code === 'Escape') {
        useCityStore.getState().setViewMode('orbital');
      }
    };
    const onUp = (e: KeyboardEvent) => keys.current.delete(e.code);
    
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup',   onUp);
    
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup',   onUp);
      keys.current.clear();
    };
  }, [active]);

  // ── Mouse look — window-level listeners bypass R3F's pointer capture ──────
  useEffect(() => {
    if (!active) {
      // Ensure clean state when not active
      dragging.current = false;
      return;
    }
    
    const cv = gl.domElement;
    if (!cv) return; // Guard against missing canvas

    const onDown = (e: MouseEvent) => {
      if (e.button === 0) {
        dragging.current = true;
        try { cv.style.cursor = 'grabbing'; } catch { /* ignore */ }
      }
    };
    
    const onUp = () => {
      dragging.current = false;
      if (active) {
        try { cv.style.cursor = 'crosshair'; } catch { /* ignore */ }
      }
    };
    
    const onMove = (e: MouseEvent) => {
      if (!dragging.current || !active) return;
      
      euler.current.y += e.movementX * 0.0025;
      euler.current.x -= e.movementY * 0.0025;
      // Clamp pitch: can't look straight up / flip
      euler.current.x = Math.max(-Math.PI / 2.4, Math.min(Math.PI / 2.4, euler.current.x));
      camera.quaternion.setFromEuler(euler.current);
    };

    // Attach to window so events don't get swallowed by R3F's canvas listeners
    window.addEventListener('mousedown', onDown);
    window.addEventListener('mouseup',   onUp);
    window.addEventListener('mousemove', onMove);
    try { cv.style.cursor = 'crosshair'; } catch { /* ignore */ }

    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup',   onUp);
      window.removeEventListener('mousemove', onMove);
      try { 
        if (cv && cv.style) cv.style.cursor = ''; 
      } catch { /* ignore */ }
      dragging.current = false;
    };
  }, [active, camera, gl.domElement]);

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
        if (!b || !b.position) return null; // Guard against undefined buildings
        
        // Landmark → Town Hall
        if (b.isLandmark) {
          const maxH = Math.max(...layout.buildings.filter(b2 => b2 && !b2.isLandmark).map(b2 => b2?.height ?? 10), 10);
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
    try {
      if (controlsRef.current && controlsRef.current.target && viewMode !== 'street') {
        liveCamera.targetX = controlsRef.current.target.x;
        liveCamera.targetZ = controlsRef.current.target.z;
      }
    } catch (e) {
      // Silently ignore - controls may be in transition state
    }
  });

  // Initial camera setup
  useEffect(() => {
    const r = layout.bounds.radius;
    camera.position.set(r * 0.75, r * 0.85, r * 1.05);
    camera.lookAt(0, 2, 0);
    camera.updateProjectionMatrix();
  }, [layout.bounds.radius, camera]);

  // Camera reset handler
  useEffect(() => {
    if (!cameraReset) return;
    const r = layout.bounds.radius;
    
    // Reset camera state
    camera.quaternion.set(0, 0, 0, 1);
    camera.up.set(0, 1, 0);
    camera.position.set(r * 0.75, r * 0.85, r * 1.05);
    camera.lookAt(0, 2, 0);
    camera.updateMatrixWorld(true);
    camera.updateProjectionMatrix();
    
    if (controlsRef.current && controlsRef.current.target) {
      controlsRef.current.target.set(0, 2, 0);
      controlsRef.current.update();
    }
    
    clearCameraReset();
    
    // Exit street mode if active
    if (viewMode === 'street') {
      setViewMode('orbital');
    }
  }, [cameraReset, layout.bounds.radius, camera, clearCameraReset, viewMode, setViewMode]);

  // Mouse-button layout: pan mode swaps LEFT from rotate → pan
  const mouseButtons = panMode
    ? { LEFT: THREE.MOUSE.PAN,    MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE }
    : { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN   };

  return (
    <>
      <CityEnvironment theme={theme} />
      <CameraTracker />
      <CameraHeightEnforcer active={viewMode !== 'street'} />
      <ZoomController />
      <FlyToController target={isPrimary ? cameraTarget : null} rawTarget={isPrimary ? rawCameraTarget : null} controlsRef={controlsRef} />

      <Ground theme={theme} bounds={layout.bounds} weather={weather} />
      {isPrimary && <StreetViewGround bounds={layout.bounds} />}
      <Trees        trees={layout.trees}             theme={theme} />
      <Streetlights lights={layout.streetlights}    theme={theme} />
      <Vehicles     vehicles={layout.vehicles}      bounds={layout.bounds} />
      <TrafficSignals signals={layout.trafficSignals} theme={theme} />
      <Weather weather={weather} />
      <CityBuildings layout={layout} theme={theme} />

      {isPrimary && <StreetWalker active={viewMode === 'street'} controlsRef={controlsRef} layout={layout} />}

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enabled={viewMode !== 'street'}
        enableDamping
        dampingFactor={0.07}
        target={[0, 2, 0]}
        mouseButtons={mouseButtons}
        minDistance={8}
        maxDistance={280}
        minPolarAngle={MIN_POLAR_ANGLE}
        maxPolarAngle={MAX_POLAR_ANGLE}
        enablePan={true}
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
  const handleCanvasError = (error: Error) => {
    console.error('[CityScene] Canvas error:', error);
  };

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
      camera={{ fov: 52, near: 0.5, far: 1500 }}
      style={{ background: theme.sky, ...style }}
      performance={{ min: 0.4 }}
      onCreated={(state) => {
        // Log successful canvas creation
        console.debug('[CityScene] Canvas created', { 
          renderer: state.gl.info.render,
          camera: state.camera.type
        });
      }}
    >
      <Suspense fallback={null}>
        <Scene layout={layout} theme={theme} isPrimary={isPrimary} />
      </Suspense>
    </Canvas>
  );
}
