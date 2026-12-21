import type { TreeData, Theme } from '../../types';

interface Props { trees: TreeData[]; theme: Theme }

function Tree({ data, theme }: { data: TreeData; theme: Theme }) {
  const [tx, , tz] = data.position;
  const s = data.scale;

  const trunkColor = theme.id === 'sakura' ? '#7A4A2A' : theme.id === 'voxel' ? '#8B4513' : '#3A2510';
  const leafColor  = theme.id === 'sakura'  ? '#FFB7C5'
                   : theme.id === 'matrix'  ? '#00AA20'
                   : theme.id === 'voxel'   ? '#228B22'
                   : theme.id === 'solaris' ? '#4A7A20'
                   : '#1A6020';

  if (data.variant === 1) {
    // Pine / cone tree
    return (
      <group position={[tx, 0, tz]} scale={[s, s, s]}>
        <mesh position={[0, 0.6, 0]} castShadow>
          <cylinderGeometry args={[0.15, 0.2, 1.2, 6]} />
          <meshStandardMaterial color={trunkColor} roughness={0.9} />
        </mesh>
        <mesh position={[0, 2.4, 0]} castShadow>
          <coneGeometry args={[1.1, 2.4, 6]} />
          <meshStandardMaterial color={leafColor} roughness={0.8} />
        </mesh>
        <mesh position={[0, 3.6, 0]} castShadow>
          <coneGeometry args={[0.8, 2.0, 6]} />
          <meshStandardMaterial color={leafColor} roughness={0.8} />
        </mesh>
      </group>
    );
  }

  if (data.variant === 2) {
    // Bush / shrub
    return (
      <group position={[tx, 0, tz]} scale={[s * 0.8, s * 0.8, s * 0.8]}>
        <mesh position={[0, 0.9, 0]} castShadow>
          <sphereGeometry args={[1.1, 8, 6]} />
          <meshStandardMaterial color={leafColor} roughness={0.9} />
        </mesh>
        <mesh position={[0.6, 0.7, 0.3]} castShadow>
          <sphereGeometry args={[0.75, 7, 5]} />
          <meshStandardMaterial color={leafColor} roughness={0.9} />
        </mesh>
      </group>
    );
  }

  // Default round tree
  return (
    <group position={[tx, 0, tz]} scale={[s, s, s]}>
      <mesh position={[0, 0.7, 0]} castShadow>
        <cylinderGeometry args={[0.18, 0.22, 1.4, 6]} />
        <meshStandardMaterial color={trunkColor} roughness={0.9} />
      </mesh>
      <mesh position={[0, 2.3, 0]} castShadow>
        <sphereGeometry args={[1.2, 10, 8]} />
        <meshStandardMaterial color={leafColor} roughness={0.85} />
      </mesh>
    </group>
  );
}

export function Trees({ trees, theme }: Props) {
  return (
    <group>
      {trees.map(t => <Tree key={t.id} data={t} theme={theme} />)}
    </group>
  );
}
