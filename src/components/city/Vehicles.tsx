/**
 * Perf-first vehicles: 3 meshes max per vehicle.
 * No individual point lights. Vehicles follow roads and obey traffic signals.
 */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { VehicleData, CityBounds } from '../../types';
import { speedMultiplier } from '../../lib/trafficSystem';

interface VP { data: VehicleData; bounds: CityBounds }
interface Props { vehicles: VehicleData[]; bounds: CityBounds }

function useRoadMotion(data: VehicleData, bounds: CityBounds) {
  const ref = useRef<THREE.Group>(null);
  const pos = useRef<[number, number, number]>([...data.startPosition]);

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const travelPos = data.direction[0] !== 0 ? pos.current[0] : pos.current[2];
    const mult = speedMultiplier(travelPos, data.intersections, data.isEWRoad, clock.elapsedTime);
    pos.current[0] += data.direction[0] * data.speed * mult;
    pos.current[2] += data.direction[2] * data.speed * mult;
    // Loop within city — reset to road start when reaching road end
    if (data.direction[0] !== 0 && pos.current[0] > data.roadEnd) pos.current[0] = data.roadStart;
    if (data.direction[2] !== 0 && pos.current[2] > data.roadEnd) pos.current[2] = data.roadStart;
    ref.current.position.set(...pos.current);
  });

  const rotY = data.direction[0] !== 0 ? Math.PI / 2 : 0;
  return { ref, rotY };
}

// ─── Car: 3 meshes (body + cabin + light strip) ───────────────────────────────

function Car({ data, bounds }: VP) {
  const { ref, rotY } = useRoadMotion(data, bounds);
  const L = data.length, W = 0.60, H = 0.42;
  return (
    <group ref={ref} rotation={[0, rotY, 0]}>
      <mesh position={[0, H / 2 + 0.12, 0]} castShadow>
        <boxGeometry args={[W, H, L]} />
        <meshStandardMaterial color={data.color} metalness={0.6} roughness={0.4} />
      </mesh>
      <mesh position={[0, H + 0.12 + 0.13, -L * 0.05]}>
        <boxGeometry args={[W - 0.08, 0.26, L * 0.54]} />
        <meshStandardMaterial color={data.color} metalness={0.5} roughness={0.5} />
      </mesh>
      {/* Front headlights (emissive strip) */}
      <mesh position={[0, H / 2 + 0.12, L / 2 + 0.01]}>
        <boxGeometry args={[W * 0.72, 0.07, 0.04]} />
        <meshStandardMaterial color="#FFFAE0" emissive="#FFFAE0" emissiveIntensity={1.2} />
      </mesh>
      {/* Rear taillights */}
      <mesh position={[0, H / 2 + 0.12, -L / 2 - 0.01]}>
        <boxGeometry args={[W * 0.72, 0.06, 0.04]} />
        <meshStandardMaterial color="#FF1010" emissive="#FF1010" emissiveIntensity={1.0} />
      </mesh>
    </group>
  );
}

// ─── Bike: 3 meshes ───────────────────────────────────────────────────────────

function Bike({ data, bounds }: VP) {
  const { ref, rotY } = useRoadMotion(data, bounds);
  return (
    <group ref={ref} rotation={[0, rotY, 0]} scale={[0.65, 0.65, 0.65]}>
      {/* Rear wheel */}
      <mesh position={[0, 0.19, -0.3]} rotation={[0, 0, Math.PI / 2]}>
        <torusGeometry args={[0.19, 0.045, 7, 14]} />
        <meshStandardMaterial color="#1A1A1A" />
      </mesh>
      {/* Front wheel */}
      <mesh position={[0, 0.19, 0.3]} rotation={[0, 0, Math.PI / 2]}>
        <torusGeometry args={[0.19, 0.045, 7, 14]} />
        <meshStandardMaterial color="#1A1A1A" />
      </mesh>
      {/* Frame + rider */}
      <mesh position={[0, 0.44, 0]}>
        <boxGeometry args={[0.13, 0.52, 0.65]} />
        <meshStandardMaterial color={data.color} metalness={0.5} roughness={0.5} />
      </mesh>
    </group>
  );
}

// ─── Bus: 3 meshes ────────────────────────────────────────────────────────────

function Bus({ data, bounds }: VP) {
  const { ref, rotY } = useRoadMotion(data, bounds);
  const L = data.length, W = 0.74, H = 0.88;
  return (
    <group ref={ref} rotation={[0, rotY, 0]}>
      <mesh position={[0, H / 2 + 0.13, 0]} castShadow>
        <boxGeometry args={[W, H, L]} />
        <meshStandardMaterial color={data.color} metalness={0.3} roughness={0.6} />
      </mesh>
      {/* Roof */}
      <mesh position={[0, H + 0.13 + 0.04, 0]}>
        <boxGeometry args={[W + 0.02, 0.07, L + 0.02]} />
        <meshStandardMaterial color="#1E2022" roughness={0.6} />
      </mesh>
      {/* Destination board */}
      <mesh position={[0, H + 0.08, L / 2 + 0.01]}>
        <boxGeometry args={[W * 0.6, 0.14, 0.04]} />
        <meshStandardMaterial color="#FFD700" emissive="#FFD700" emissiveIntensity={0.6} />
      </mesh>
      {/* Headlights */}
      <mesh position={[0, H * 0.3 + 0.13, L / 2 + 0.01]}>
        <boxGeometry args={[W * 0.75, 0.09, 0.04]} />
        <meshStandardMaterial color="#FFFAE0" emissive="#FFFAE0" emissiveIntensity={1.0} />
      </mesh>
    </group>
  );
}

export function Vehicles({ vehicles, bounds }: Props) {
  return (
    <group>
      {vehicles.map(v =>
        v.type === 'bike' ? <Bike key={v.id} data={v} bounds={bounds} /> :
        v.type === 'bus'  ? <Bus  key={v.id} data={v} bounds={bounds} /> :
                            <Car  key={v.id} data={v} bounds={bounds} />
      )}
    </group>
  );
}
