import { useRef, useMemo, useState, useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { WeatherMode } from '../../store/store';

// Auto weather cycle order (excluding 'auto' itself)
const AUTO_WEATHER_CYCLE: Exclude<WeatherMode, 'auto'>[] = ['sunny', 'cloudy', 'rain', 'storm', 'snow', 'fog', 'sandstorm'];
const AUTO_CYCLE_INTERVAL = 30000; // 30 seconds per weather

// ─── Rain ─────────────────────────────────────────────────────────────────────

function Rain({ intensity = 1 }: { intensity?: number }) {
  const COUNT  = Math.floor(2200 * intensity);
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
  }, [COUNT]);

  const speeds = useMemo(() => {
    const s = new Float32Array(COUNT);
    for (let i = 0; i < COUNT; i++) s[i] = (0.38 + Math.random() * 0.42) * intensity;
    return s;
  }, [COUNT, intensity]);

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
      <lineBasicMaterial color="#9AC8E0" transparent opacity={0.38 * intensity} depthWrite={false} fog={false} />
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

// ─── Sandstorm particles ──────────────────────────────────────────────────────

function Sandstorm() {
  const COUNT  = 1800;
  const SPREAD = 180;
  const YMAX   = 40;

  const { positions, offsets, speeds } = useMemo(() => {
    const positions = new Float32Array(COUNT * 3);
    const offsets   = new Float32Array(COUNT);
    const speeds    = new Float32Array(COUNT);
    for (let i = 0; i < COUNT; i++) {
      positions[i*3]   = (Math.random() - 0.5) * SPREAD;
      positions[i*3+1] = Math.random() * YMAX;
      positions[i*3+2] = (Math.random() - 0.5) * SPREAD;
      offsets[i]  = Math.random() * Math.PI * 2;
      speeds[i]   = 0.15 + Math.random() * 0.25;
    }
    return { positions, offsets, speeds };
  }, []);

  const geomRef = useRef<THREE.BufferGeometry>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    for (let i = 0; i < COUNT; i++) {
      // Horizontal wind movement
      positions[i*3]   += speeds[i] * 0.8;
      positions[i*3+1] += Math.sin(t * 2 + offsets[i]) * 0.03;
      positions[i*3+2] += Math.cos(t * 1.5 + offsets[i]) * 0.05;
      
      // Wrap around
      if (positions[i*3] > SPREAD / 2) {
        positions[i*3]   = -SPREAD / 2;
        positions[i*3+1] = Math.random() * YMAX;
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
      <pointsMaterial size={0.6} color="#D4A574" transparent opacity={0.65} depthWrite={false} fog={false} />
    </points>
  );
}

// ─── Lightning flash ──────────────────────────────────────────────────────────

function Lightning() {
  const { scene } = useThree();
  const lastFlash = useRef(0);
  const flashLight = useRef<THREE.PointLight>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    
    // Random lightning every 3-8 seconds
    if (t - lastFlash.current > 3 + Math.random() * 5) {
      lastFlash.current = t;
      if (flashLight.current) {
        flashLight.current.intensity = 15 + Math.random() * 10;
        flashLight.current.position.set(
          (Math.random() - 0.5) * 100,
          50 + Math.random() * 20,
          (Math.random() - 0.5) * 100
        );
      }
    }
    
    // Decay flash
    if (flashLight.current && flashLight.current.intensity > 0) {
      flashLight.current.intensity *= 0.85;
      if (flashLight.current.intensity < 0.1) flashLight.current.intensity = 0;
    }
  });

  return (
    <pointLight ref={flashLight} color="#E8E8FF" intensity={0} distance={200} decay={1.5} />
  );
}

// ─── Clouds layer ─────────────────────────────────────────────────────────────

function Clouds({ opacity = 0.4, speed = 0.3 }: { opacity?: number; speed?: number }) {
  const COUNT = 25;
  const SPREAD = 200;
  const HEIGHT = 60;

  const clouds = useMemo(() => {
    return Array.from({ length: COUNT }, (_, i) => ({
      position: [
        (Math.random() - 0.5) * SPREAD,
        HEIGHT + Math.random() * 15,
        (Math.random() - 0.5) * SPREAD,
      ] as [number, number, number],
      scale: 8 + Math.random() * 12,
      speed: (0.5 + Math.random() * 0.5) * speed,
      offset: Math.random() * 1000,
    }));
  }, [speed]);

  const groupRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const t = clock.elapsedTime;
    groupRef.current.children.forEach((cloud, i) => {
      const data = clouds[i];
      cloud.position.x = data.position[0] + Math.sin(t * data.speed * 0.1 + data.offset) * 20;
      cloud.position.z = data.position[2] + t * data.speed;
      if (cloud.position.z > SPREAD / 2) cloud.position.z = -SPREAD / 2;
    });
  });

  return (
    <group ref={groupRef}>
      {clouds.map((cloud, i) => (
        <mesh key={i} position={cloud.position}>
          <sphereGeometry args={[cloud.scale, 8, 6]} />
          <meshBasicMaterial color="#CCCCCC" transparent opacity={opacity} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

// ─── Dynamic fog controller ───────────────────────────────────────────────────

function FogController({ weather }: { weather: Exclude<WeatherMode, 'auto'> }) {
  const { scene } = useThree();

  useFrame(({ clock }) => {
    if (!scene.fog) return;
    const fog = scene.fog as THREE.Fog;
    const t = clock.elapsedTime;

    switch (weather) {
      case 'sunny':
        fog.near = 80;
        fog.far  = 300;
        break;
      case 'cloudy':
        fog.near = 60 + Math.sin(t * 0.05) * 10;
        fog.far  = 200 + Math.sin(t * 0.04) * 20;
        break;
      case 'rain':
        fog.near = 35 + Math.sin(t * 0.09) * 12;
        fog.far  = 130 + Math.sin(t * 0.06) * 22;
        break;
      case 'storm':
        fog.near = 20 + Math.sin(t * 0.15) * 15;
        fog.far  = 90 + Math.sin(t * 0.12) * 25;
        break;
      case 'snow':
        fog.near = 25 + Math.sin(t * 0.07) * 10;
        fog.far  = 110 + Math.sin(t * 0.05) * 18;
        break;
      case 'fog':
        fog.near = 10 + Math.sin(t * 0.11) * 14;
        fog.far  = 65 + Math.sin(t * 0.08) * 22;
        break;
      case 'sandstorm':
        fog.near = 15 + Math.sin(t * 0.13) * 10;
        fog.far  = 70 + Math.sin(t * 0.10) * 20;
        break;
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

// ─── Snow ground cover ────────────────────────────────────────────────────────

function SnowGround() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
      <planeGeometry args={[200, 200]} />
      <meshStandardMaterial
        color="#F0F4F8"
        metalness={0.1}
        roughness={0.9}
        transparent
        opacity={0.35}
      />
    </mesh>
  );
}

// ─── Sand dust overlay ────────────────────────────────────────────────────────

function SandOverlay() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
      <planeGeometry args={[200, 200]} />
      <meshBasicMaterial
        color="#C4A060"
        transparent
        opacity={0.12}
      />
    </mesh>
  );
}

// ─── Exported Weather ─────────────────────────────────────────────────────────

interface Props { weather: WeatherMode }

export function Weather({ weather }: Props) {
  // Auto-cycle state
  const [autoWeather, setAutoWeather] = useState<Exclude<WeatherMode, 'auto'>>('sunny');
  
  useEffect(() => {
    if (weather !== 'auto') return;
    
    // Start cycling
    const interval = setInterval(() => {
      setAutoWeather(prev => {
        const idx = AUTO_WEATHER_CYCLE.indexOf(prev);
        return AUTO_WEATHER_CYCLE[(idx + 1) % AUTO_WEATHER_CYCLE.length];
      });
    }, AUTO_CYCLE_INTERVAL);
    
    return () => clearInterval(interval);
  }, [weather]);
  
  // Determine effective weather
  const effectiveWeather = weather === 'auto' ? autoWeather : weather;
  
  return (
    <>
      <FogController weather={effectiveWeather} />
      
      {/* Sunny - just ambient, no particles */}
      
      {/* Cloudy - floating clouds */}
      {effectiveWeather === 'cloudy' && <Clouds opacity={0.35} speed={0.2} />}
      
      {/* Rain - rain streaks + puddles */}
      {effectiveWeather === 'rain' && (
        <>
          <Rain intensity={1} />
          <Puddles />
          <Clouds opacity={0.5} speed={0.4} />
        </>
      )}
      
      {/* Storm - heavy rain + lightning + dark clouds */}
      {effectiveWeather === 'storm' && (
        <>
          <Rain intensity={1.8} />
          <Puddles />
          <Lightning />
          <Clouds opacity={0.7} speed={0.8} />
        </>
      )}
      
      {/* Snow - snowflakes + ground cover */}
      {effectiveWeather === 'snow' && (
        <>
          <Snow />
          <SnowGround />
          <Clouds opacity={0.4} speed={0.15} />
        </>
      )}
      
      {/* Fog - just heavy fog, no particles */}
      {effectiveWeather === 'fog' && <Clouds opacity={0.6} speed={0.1} />}
      
      {/* Sandstorm - sand particles + dust overlay */}
      {effectiveWeather === 'sandstorm' && (
        <>
          <Sandstorm />
          <SandOverlay />
        </>
      )}
    </>
  );
}
