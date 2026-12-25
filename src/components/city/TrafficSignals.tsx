import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { TrafficSignalData, Theme } from '../../types';
import { getSignalState } from '../../lib/trafficSystem';

interface Props { signals: TrafficSignalData[]; theme: Theme }

function Signal({ data }: { data: TrafficSignalData }) {
  const redRef    = useRef<THREE.Mesh>(null);
  const yellowRef = useRef<THREE.Mesh>(null);
  const greenRef  = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (!redRef.current || !yellowRef.current || !greenRef.current) return;
    const state = getSignalState(data.phaseOffset, clock.elapsedTime);

    const setIntensity = (m: THREE.Mesh, v: number) => {
      (m.material as THREE.MeshStandardMaterial).emissiveIntensity = v;
    };
    setIntensity(redRef.current,    state === 'red'    ? 3.0 : 0.04);
    setIntensity(yellowRef.current, state === 'yellow' ? 3.0 : 0.04);
    setIntensity(greenRef.current,  state === 'green'  ? 3.0 : 0.04);
  });

  const { position, rotation } = data;

  // Shared materials (non-reactive, mutated by useFrame)
  const redMat    = useMemo(() => new THREE.MeshStandardMaterial({ color: '#CC0000', emissive: '#FF0000', emissiveIntensity: 0.04, roughness: 0.3 }), []);
  const yellowMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#AA8800', emissive: '#FFD020', emissiveIntensity: 0.04, roughness: 0.3 }), []);
  const greenMat  = useMemo(() => new THREE.MeshStandardMaterial({ color: '#006600', emissive: '#20E040', emissiveIntensity: 3.0,  roughness: 0.3 }), []);

  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {/* Base pad */}
      <mesh position={[0, 0.1, 0]} receiveShadow>
        <cylinderGeometry args={[0.18, 0.22, 0.2, 7]} />
        <meshStandardMaterial color="#484844" roughness={0.9} />
      </mesh>

      {/* Pole */}
      <mesh position={[0, 2.6, 0]} castShadow>
        <cylinderGeometry args={[0.045, 0.085, 5.0, 8]} />
        <meshStandardMaterial color="#404448" metalness={0.65} roughness={0.5} />
      </mesh>

      {/* Horizontal arm */}
      <mesh position={[0.55, 5.1, 0]} rotation={[0, 0, -Math.PI / 10]}>
        <cylinderGeometry args={[0.035, 0.040, 1.15, 7]} />
        <meshStandardMaterial color="#404448" metalness={0.65} roughness={0.5} />
      </mesh>

      {/* Signal housing */}
      <mesh position={[1.1, 5.0, 0]}>
        <boxGeometry args={[0.30, 1.05, 0.30]} />
        <meshStandardMaterial color="#1A1C1E" roughness={0.75} metalness={0.2} />
      </mesh>
      {/* Housing visor */}
      <mesh position={[1.1, 5.0, 0.18]}>
        <boxGeometry args={[0.26, 1.0, 0.07]} />
        <meshStandardMaterial color="#111214" roughness={0.8} />
      </mesh>

      {/* Red light */}
      <mesh ref={redRef} position={[1.1, 5.33, 0.16]}>
        <circleGeometry args={[0.095, 14]} />
        <primitive object={redMat} />
      </mesh>
      {/* Yellow light */}
      <mesh ref={yellowRef} position={[1.1, 5.0, 0.16]}>
        <circleGeometry args={[0.095, 14]} />
        <primitive object={yellowMat} />
      </mesh>
      {/* Green light */}
      <mesh ref={greenRef} position={[1.1, 4.67, 0.16]}>
        <circleGeometry args={[0.095, 14]} />
        <primitive object={greenMat} />
      </mesh>

      {/* Back panel (faces building side) */}
      <mesh position={[1.1, 5.0, -0.16]} rotation={[0, Math.PI, 0]}>
        <boxGeometry args={[0.26, 1.0, 0.03]} />
        <meshStandardMaterial color="#2A2C2E" roughness={0.8} />
      </mesh>
    </group>
  );
}

export function TrafficSignals({ signals, theme: _theme }: Props) {
  // Limit to first 40 signals (4 per intersection × ~10 intersections max) for performance
  return (
    <group>
      {signals.slice(0, 40).map(s => <Signal key={s.id} data={s} />)}
    </group>
  );
}
