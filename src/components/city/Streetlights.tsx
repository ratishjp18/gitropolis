import type { StreetlightData, Theme } from '../../types';

interface Props { lights: StreetlightData[]; theme: Theme }

function Streetlight({ data, theme }: { data: StreetlightData; theme: Theme }) {
  const [x, , z] = data.position;
  const poleColor = '#2A3040';
  const bulbColor = theme.accentColor;

  return (
    <group position={[x, 0, z]}>
      {/* Pole */}
      <mesh position={[0, 2.5, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.1, 5, 6]} />
        <meshStandardMaterial color={poleColor} metalness={0.8} roughness={0.4} />
      </mesh>
      {/* Arm */}
      <mesh position={[0.6, 4.9, 0]} rotation={[0, 0, -Math.PI / 8]}>
        <cylinderGeometry args={[0.05, 0.05, 1.3, 5]} />
        <meshStandardMaterial color={poleColor} metalness={0.8} roughness={0.4} />
      </mesh>
      {/* Bulb */}
      <mesh position={[1.1, 4.7, 0]}>
        <sphereGeometry args={[0.18, 8, 6]} />
        <meshStandardMaterial color={bulbColor} emissive={bulbColor} emissiveIntensity={2.5} />
      </mesh>
      {/* Point light */}
      <pointLight
        position={[1.1, 4.5, 0]}
        color={bulbColor}
        intensity={4}
        distance={12}
        decay={2}
      />
    </group>
  );
}

export function Streetlights({ lights, theme }: Props) {
  // Limit rendered lights for performance
  const visible = lights.slice(0, 60);
  return (
    <group>
      {visible.map(l => <Streetlight key={l.id} data={l} theme={theme} />)}
    </group>
  );
}
