import { useMemo, useEffect, useRef } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Theme } from '../../types';

interface Props { theme: Theme }

// ─── Procedural IBL ──────────────────────────────────────────────────────────

function EnvironmentMap({ theme }: Props) {
  const { gl, scene } = useThree();
  useEffect(() => {
    const W = 512, H = 256;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d')!;
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    if (theme.isNight) {
      sky.addColorStop(0, '#0A1428'); sky.addColorStop(0.42, '#1A2840');
      sky.addColorStop(0.52, '#283040'); sky.addColorStop(1, '#20242C');
    } else {
      sky.addColorStop(0, '#5090C8'); sky.addColorStop(0.4, '#A8C8E0');
      sky.addColorStop(0.52, '#D8C8A8'); sky.addColorStop(1, '#706050');
    }
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    const horizon = H * 0.52;
    for (let i = 0; i < 42; i++) {
      const bx = i * 13, bh = 10 + ((i * 41) % 38);
      ctx.fillStyle = theme.isNight ? `rgba(${18+(i%5)},${24+(i%7)},${36+(i%9)},1)` : `rgba(90,100,110,0.9)`;
      ctx.fillRect(bx, horizon - bh, 10, bh + H * 0.5);
      if (theme.isNight) {
        ctx.fillStyle = `rgba(255,220,150,${0.3+(i%4)*0.08})`;
        for (let wy = horizon - bh + 4; wy < horizon - 4; wy += 6)
          if ((i + wy) % 3 !== 0) ctx.fillRect(bx + 2, wy, 2, 3);
      }
    }
    const src = new THREE.CanvasTexture(c);
    src.colorSpace = THREE.SRGBColorSpace;
    src.mapping = THREE.EquirectangularReflectionMapping;
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromEquirectangular(src);
    const prev = scene.environment;
    scene.environment = env.texture;
    src.dispose(); pmrem.dispose();
    return () => { if (scene.environment === env.texture) scene.environment = prev; env.dispose(); };
  }, [gl, scene, theme.isNight, theme.id]);
  return null;
}

// ─── Stars ───────────────────────────────────────────────────────────────────

function Stars() {
  const positions = useMemo(() => {
    const p = new Float32Array(1600 * 3);
    let s = 42;
    const r = () => ((s = Math.imul(s, 1664525) + 1013904223 >>> 0) / 4294967296);
    for (let i = 0; i < 1600; i++) {
      const a = r() * Math.PI * 2, y = r(), rad = 360 + r() * 140;
      const flat = Math.sqrt(1 - y * y);
      p.set([rad * flat * Math.cos(a), rad * y, rad * flat * Math.sin(a)], i * 3);
    }
    return p;
  }, []);
  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#D8E8FF" size={0.65} transparent opacity={0.6} depthWrite={false} fog={false} />
    </points>
  );
}

function MilkyWay() {
  const positions = useMemo(() => {
    const p = new Float32Array(2800 * 3);
    let s = 1234;
    const r = () => ((s = Math.imul(s, 1664525) + 1013904223 >>> 0) / 4294967296);
    for (let i = 0; i < 2800; i++) {
      const theta = r() * Math.PI * 2;
      // Narrow gaussian band ±18° tilted at 35°
      const band  = (r() - 0.5) * 0.32;
      const tilt  = Math.PI * 0.19; // ~35° tilt
      const rad   = 370 + r() * 60;
      const x0 = rad * Math.cos(theta);
      const y0 = rad * band;
      const z0 = rad * Math.sin(theta);
      // Rotate band by tilt around Z
      p[i*3]   = x0 * Math.cos(tilt) - y0 * Math.sin(tilt);
      p[i*3+1] = Math.abs(x0 * Math.sin(tilt) + y0 * Math.cos(tilt));
      p[i*3+2] = z0;
    }
    return p;
  }, []);
  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#C8D4FF" size={0.3} transparent opacity={0.22} depthWrite={false} fog={false} />
    </points>
  );
}

// ─── Moon ────────────────────────────────────────────────────────────────────

function Moon() {
  // Closer so fog doesn't swallow it; fog={false} on every material
  return (
    <group position={[140, 170, -150]}>
      {/* Main lit sphere */}
      <mesh renderOrder={2}>
        <sphereGeometry args={[16, 28, 24]} />
        <meshStandardMaterial
          color="#F5EDD0" emissive="#D8C880" emissiveIntensity={0.4}
          roughness={0.85} metalness={0.0}
          fog={false}
        />
      </mesh>
      {/* Crescent shadow — offset dark sphere carves the lit face */}
      <mesh position={[9, 2.5, 1]} renderOrder={3}>
        <sphereGeometry args={[15.6, 22, 20]} />
        <meshBasicMaterial color="#0A1428" fog={false} />
      </mesh>
      {/* Soft outer glow */}
      <mesh renderOrder={1}>
        <sphereGeometry args={[26, 14, 12]} />
        <meshBasicMaterial
          color="#E8D890" transparent opacity={0.09}
          depthWrite={false} blending={THREE.AdditiveBlending}
          side={THREE.BackSide} fog={false}
        />
      </mesh>
      <pointLight color="#C8D4F0" intensity={6} distance={900} decay={1.0} />
    </group>
  );
}

// ─── Shooting Stars & Meteors ─────────────────────────────────────────────────

interface StarDef {
  startPos: THREE.Vector3;
  dir: THREE.Vector3;       // normalised travel direction
  speed: number;
  length: number;
  isMeteor: boolean;
  delay: number;
}

function ShootingStars() {
  const COUNT  = 7;
  const meshRefs = useRef<(THREE.Mesh | null)[]>([]);
  const progress = useRef<number[]>([]);

  const stars = useMemo<StarDef[]>(() => {
    let seed = 999;
    const r = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
    return Array.from({ length: COUNT }, (_, i) => {
      const isMeteor = i >= COUNT - 2;              // last 2 are meteors
      return {
        startPos: new THREE.Vector3(
          (r() - 0.5) * 400,
          180 + r() * 80,
          (r() - 0.5) * 400,
        ),
        dir: new THREE.Vector3(
          -0.5 - r() * 0.4,                         // mostly leftward
          -0.3 - r() * 0.3,                         // slightly downward
          -0.1 + (r() - 0.5) * 0.3,
        ).normalize(),
        speed: isMeteor ? 55 + r() * 30 : 90 + r() * 60,
        length: isMeteor ? 12 + r() * 10 : 5 + r() * 8,
        isMeteor,
        delay: i * 3.0 + r() * 8,
      };
    });
  }, []);

  // Initialise progress with negative delays so they stagger
  useMemo(() => { progress.current = stars.map(s => -s.delay); }, [stars]);

  // Rotation: orient along travel direction
  const rotations = useMemo(() =>
    stars.map(s => {
      const q = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 0, 1),
        s.dir,
      );
      return new THREE.Euler().setFromQuaternion(q);
    }), [stars]);

  useFrame((_, dt) => {
    stars.forEach((s, i) => {
      progress.current[i] += dt;
      const p = progress.current[i];
      const duration = s.length / s.speed * 60;    // ~1–2 s

      const mesh = meshRefs.current[i];
      if (!mesh) return;

      if (p < 0 || p > duration) {
        mesh.visible = false;
        if (p > duration + 3 + Math.random() * 12) progress.current[i] = -(2 + Math.random() * 6);
        return;
      }

      mesh.visible = true;
      const t = p / duration;
      mesh.position.copy(s.startPos).addScaledVector(s.dir, p * s.speed);

      // Fade in quickly, hold, fade out at end
      const alpha = t < 0.08 ? t / 0.08 : t > 0.85 ? (1 - t) / 0.15 : 1.0;
      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = alpha * (s.isMeteor ? 0.95 : 0.80);
    });
  });

  return (
    <group renderOrder={999}>
      {stars.map((s, i) => (
        <mesh
          key={i}
          ref={el => { meshRefs.current[i] = el; }}
          rotation={rotations[i]}
          visible={false}
        >
          {/* Elongated capsule shape */}
          <capsuleGeometry args={[s.isMeteor ? 0.45 : 0.18, s.length, 4, 8]} />
          <meshBasicMaterial
            color={s.isMeteor ? '#FF9050' : '#E8F0FF'}
            transparent
            opacity={0}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            fog={false}
          />
        </mesh>
      ))}
    </group>
  );
}

// ─── Sun (day mode) ───────────────────────────────────────────────────────────

function Sun({ sunPos }: { sunPos: [number, number, number] }) {
  // Push along sun direction to distance 220 — just inside or at fogFar
  const v = new THREE.Vector3(...sunPos).normalize().multiplyScalar(200);

  return (
    <group position={v.toArray() as [number, number, number]}>
      {/* Core disc */}
      <mesh renderOrder={2}>
        <sphereGeometry args={[22, 22, 18]} />
        <meshBasicMaterial color="#FFFCB0" fog={false} />
      </mesh>
      {/* Inner corona */}
      <mesh renderOrder={1}>
        <sphereGeometry args={[32, 16, 14]} />
        <meshBasicMaterial
          color="#FFE840" transparent opacity={0.28}
          depthWrite={false} blending={THREE.AdditiveBlending}
          side={THREE.BackSide} fog={false}
        />
      </mesh>
      {/* Outer diffusion */}
      <mesh renderOrder={0}>
        <sphereGeometry args={[55, 12, 10]} />
        <meshBasicMaterial
          color="#FFD020" transparent opacity={0.09}
          depthWrite={false} blending={THREE.AdditiveBlending}
          side={THREE.BackSide} fog={false}
        />
      </mesh>
    </group>
  );
}

// ─── Main export ─────────────────────────────────────────────────────────────

export function CityEnvironment({ theme }: Props) {
  const skyHigh = theme.isNight ? '#8AAAC8' : '#D0E8FF';
  const skyLow  = theme.isNight ? '#3A3028' : '#907860';
  
  // Extended fog for open world feel - pushed much further out
  const fogNear = theme.fogNear * 1.5;
  const fogFar = Math.max(theme.fogFar * 2.5, 600);

  return (
    <>
      <fog attach="fog" args={[theme.fog, fogNear, fogFar]} />
      <EnvironmentMap theme={theme} />

      <hemisphereLight color={skyHigh} groundColor={skyLow}
        intensity={theme.isNight ? 0.28 : 0.60} />
      <ambientLight color={theme.ambientColor} intensity={theme.ambientIntensity * 0.5} />

      <directionalLight
        position={theme.sunPosition}
        color={theme.sunColor}
        intensity={theme.sunIntensity}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={1}
        shadow-camera-far={450}
        shadow-camera-left={-110}
        shadow-camera-right={110}
        shadow-camera-top={110}
        shadow-camera-bottom={-110}
        shadow-bias={-0.0003}
        shadow-normalBias={0.03}
        shadow-radius={theme.isNight ? 2 : 4}
      />
      <directionalLight
        position={[-theme.sunPosition[0] * 0.5, 25, -theme.sunPosition[2] * 0.5]}
        color={theme.isNight ? '#7090C0' : '#FFF0D8'}
        intensity={theme.isNight ? 0.18 : 0.28}
      />

      {/* Night sky */}
      {theme.isNight && <>
        <Stars />
        <MilkyWay />
        <Moon />
        <ShootingStars />
      </>}

      {/* Day sky */}
      {!theme.isNight && <Sun sunPos={theme.sunPosition} />}
    </>
  );
}
