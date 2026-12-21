import { useMemo } from 'react';
import * as THREE from 'three';
import type { Theme, CityBounds } from '../../types';

interface Props { theme: Theme; bounds: CityBounds }

export function Ground({ theme, bounds }: Props) {
  const size = bounds.radius * 2 + 60;

  const groundTex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 1024;
    const ctx = c.getContext('2d')!;

    // Base asphalt
    ctx.fillStyle = theme.groundColor;
    ctx.fillRect(0, 0, 1024, 1024);

    // Grid lines (roads)
    ctx.strokeStyle = theme.roadColor;
    ctx.lineWidth = 3;
    const cells = 24;
    const step = 1024 / cells;
    for (let i = 0; i <= cells; i++) {
      ctx.beginPath(); ctx.moveTo(i * step, 0); ctx.lineTo(i * step, 1024); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * step); ctx.lineTo(1024, i * step); ctx.stroke();
    }

    // Dashed road centre lines
    ctx.strokeStyle = theme.isNight ? 'rgba(255,200,0,0.15)' : 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 1;
    ctx.setLineDash([8, 8]);
    for (let i = 0; i <= cells; i++) {
      ctx.beginPath(); ctx.moveTo(i * step, 0); ctx.lineTo(i * step, 1024); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * step); ctx.lineTo(1024, i * step); ctx.stroke();
    }
    ctx.setLineDash([]);

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(size / 60, size / 60);
    return tex;
  }, [theme, size]);

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]} receiveShadow>
      <planeGeometry args={[size, size]} />
      <meshStandardMaterial map={groundTex} roughness={0.9} metalness={0.0} />
    </mesh>
  );
}
