import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { VehicleData, CityBounds } from '../../types';

interface VehicleProps { data: VehicleData; bounds: CityBounds }
interface Props { vehicles: VehicleData[]; bounds: CityBounds }

function Vehicle({ data, bounds }: VehicleProps) {
  const ref = useRef<THREE.Group>(null);
  const pos = useRef<[number, number, number]>([...data.startPosition]);
  const travelDistance = (bounds.radius * 2) + 20;

  useFrame(() => {
    if (!ref.current) return;
    pos.current[0] += data.direction[0] * data.speed;
    pos.current[1] += data.direction[1] * data.speed;
    pos.current[2] += data.direction[2] * data.speed;

    // Reset when out of bounds
    if (
      Math.abs(pos.current[0]) > travelDistance / 2 + 10 ||
      Math.abs(pos.current[2]) > travelDistance / 2 + 10
    ) {
      pos.current = [...data.startPosition];
    }

    ref.current.position.set(...pos.current);
  });

  const isXAxis = data.direction[0] !== 0;
  const rotation: [number, number, number] = isXAxis ? [0, Math.PI / 2, 0] : [0, 0, 0];
  const L = data.length;

  return (
    <group ref={ref} rotation={rotation}>
      {/* Body */}
      <mesh position={[0, 0.25, 0]} castShadow>
        <boxGeometry args={[L, 0.4, 0.55]} />
        <meshStandardMaterial color={data.color} metalness={0.6} roughness={0.4} />
      </mesh>
      {/* Roof */}
      <mesh position={[0, 0.52, 0]}>
        <boxGeometry args={[L * 0.6, 0.25, 0.48]} />
        <meshStandardMaterial color={data.color} metalness={0.6} roughness={0.4} />
      </mesh>
      {/* Headlights */}
      <mesh position={[L / 2 + 0.01, 0.25, 0.1]}>
        <boxGeometry args={[0.05, 0.1, 0.1]} />
        <meshBasicMaterial color="#FFFAE0" />
      </mesh>
      <pointLight position={[L / 2 + 0.5, 0.3, 0]} color="#FFFAE0" intensity={1.5} distance={6} decay={2} />
      {/* Tail lights */}
      <mesh position={[-L / 2 - 0.01, 0.25, 0]}>
        <boxGeometry args={[0.05, 0.1, 0.18]} />
        <meshBasicMaterial color="#FF2020" />
      </mesh>
    </group>
  );
}

export function Vehicles({ vehicles, bounds }: Props) {
  return (
    <group>
      {vehicles.map(v => <Vehicle key={v.id} data={v} bounds={bounds} />)}
    </group>
  );
}
