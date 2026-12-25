/** Perf-first trees: 2 meshes each (trunk + canopy). */
import type { TreeData, Theme } from '../../types';
import * as THREE from 'three';

interface Props { trees: TreeData[]; theme: Theme }

function leafColor(theme: Theme) {
  return theme.id === 'sakura'  ? '#CC8898'
       : theme.id === 'matrix'  ? '#1A6830'
       : theme.id === 'voxel'   ? '#3A7A28'
       : theme.id === 'solaris' ? '#6A7830'
       : '#3A6028';
}
function barkColor(theme: Theme) {
  return theme.id === 'sakura' ? '#7A5040' : '#5A4030';
}

function Tree({ data, theme }: { data: TreeData; theme: Theme }) {
  const [tx, , tz] = data.position;
  const s   = data.scale;
  const lf  = leafColor(theme);
  const brk = barkColor(theme);

  // Pine variant — stacked cones
  if (data.variant === 1) {
    const dark = '#' + new THREE.Color(lf).multiplyScalar(0.75).getHexString();
    return (
      <group position={[tx, 0, tz]} scale={s}>
        <mesh position={[0, 0.65, 0]} castShadow>
          <cylinderGeometry args={[0.13, 0.20, 1.3, 6]} />
          <meshStandardMaterial color={brk} roughness={1.0} />
        </mesh>
        <mesh position={[0, 2.1, 0]} castShadow>
          <coneGeometry args={[1.1, 2.6, 8]} />
          <meshStandardMaterial color={lf} roughness={0.92} />
        </mesh>
        <mesh position={[0, 3.2, 0]} castShadow>
          <coneGeometry args={[0.75, 1.9, 8]} />
          <meshStandardMaterial color={dark} roughness={0.94} />
        </mesh>
      </group>
    );
  }

  // Default round tree — trunk + sphere
  return (
    <group position={[tx, 0, tz]} scale={s}>
      <mesh position={[0, 0.9, 0]} castShadow>
        <cylinderGeometry args={[0.11, 0.18, 1.8, 7]} />
        <meshStandardMaterial color={brk} roughness={1.0} />
      </mesh>
      <mesh position={[0, 2.7, 0]} castShadow>
        <sphereGeometry args={[1.25, 8, 7]} />
        <meshStandardMaterial color={lf} roughness={0.92} />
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
