/**
 * GTA Vice City-style radar minimap.
 *
 * Rendering pipeline every frame:
 *  1. Circular clip (stationary)
 *  2. Full background gradient (fills entire clipped circle — no crescent gaps)
 *  3. ctx.translate(center) + ctx.rotate(-camAngle): rotating world layer
 *       → city block fill (R*2.5 square, always covers circle at any angle)
 *       → roads, sidewalks
 *       → Town Hall plaza + Y-wings
 *       → trees, buildings, vehicles
 *  4. Camera arrow at canvas centre, pointing up (stationary)
 *  5. N indicator on circumference — moves as camera rotates
 *  6. Outer ring
 *
 * Camera data: liveCamera (written by CameraTracker every R3F frame, 60 fps).
 */
import { useRef, useEffect, useState, useCallback } from 'react';
import { useCityStore } from '../../store/store';
import { LANGUAGE_COLORS, CELL_SIZE } from '../../lib/cityGenerator';
import { liveCamera } from '../../lib/liveCamera';
import type { CityLayout } from '../../types';

const SIZE     = 170;
const EXP_SIZE = 460;
const ROAD_W   = 4.4;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace(/^#/, '').padEnd(6, '0');
  const f = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
  return [parseInt(f.slice(0,2),16)||0, parseInt(f.slice(2,4),16)||0, parseInt(f.slice(4,6),16)||0];
}

function themeColors(isNight: boolean) {
  return isNight
    ? { cityBlock:'#0f1825', road:'#1a2535', sidewalk:'#1e2d40',
        park:'rgba(13,31,13,0.85)', tree:'#1a4a1a', bldOp:0.65, outline:'rgba(255,255,255,0.12)' }
    : { cityBlock:'#c8d8e4',  road:'#8a8878', sidewalk:'#a8a898',
        park:'rgba(90,138,58,0.65)', tree:'#3a6a1a', bldOp:0.75, outline:'rgba(0,0,0,0.25)' };
}

// ─── Full-frame draw (GTA Vice City pipeline) ─────────────────────────────────

function drawFrame(
  canvas: HTMLCanvasElement,
  layout: CityLayout,
  camAngle: number,
  targetX: number,
  targetZ: number,
  zoom: number,
  northUp: boolean,         // north-up mode: map doesn't rotate, arrow rotates
  isNight: boolean,
  accentColor: string,
  selectedId: string | null,
  elapsedSec: number,
  size: number,
) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
    canvas.width  = size * dpr;
    canvas.height = size * dpr;
    // Explicit CSS size to match logical size — prevents DPI mismatch
    canvas.style.width  = `${size}px`;
    canvas.style.height = `${size}px`;
  }
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, size, size);

  const half  = size / 2;
  const R     = half - 1;
  const C     = themeColors(isNight);
  const { bounds, buildings, trees, vehicles } = layout;

  // Scale: fit entire city span into the circle
  const pad    = CELL_SIZE * 2;
  const worldW = bounds.maxX - bounds.minX + pad * 2;
  const worldD = bounds.maxZ - bounds.minZ + pad * 2;
  const scale  = (size * 0.9) / Math.max(worldW, worldD) * zoom;

  // World → layer coords (layer is translated to canvas centre, so (0,0)=targetX,Z)
  const W = (wx: number, wz: number): [number, number] =>
    [(wx - targetX) * scale, (wz - targetZ) * scale];

  // ── 1. Circular clip (stationary) ─────────────────────────────────────────
  ctx.save();
  ctx.beginPath();
  ctx.arc(half, half, R, 0, Math.PI * 2);
  ctx.clip();

  // ── 2. Background — fills entire circle, never leaves a gap ───────────────
  const bg = ctx.createRadialGradient(half, half, 0, half, half, R);
  if (isNight) {
    bg.addColorStop(0,   'rgba(10,16,26,0.95)');
    bg.addColorStop(0.7, 'rgba(8,12,20,0.98)');
    bg.addColorStop(1,   'rgba(5,8,14,1)');
  } else {
    bg.addColorStop(0,   'rgba(185,205,220,0.97)');
    bg.addColorStop(0.7, 'rgba(170,192,210,0.99)');
    bg.addColorStop(1,   'rgba(155,178,198,1)');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // ── 3. Rotating world layer ───────────────────────────────────────────────
  ctx.save();
  ctx.translate(half, half);
  if (!northUp) ctx.rotate(-camAngle); // GTA style: map rotates, arrow stays up

  // 3a. City block fill — MUST cover the ENTIRE visible circle at any rotation.
  //     Draw a huge square centered at (0,0) in layer coords. Since this layer
  //     is centered on the camera target, (0,0) is always at canvas center.
  //     Make it 3× the circle diameter to guarantee coverage at any zoom/rotation.
  const fillSize = size * 3;
  ctx.fillStyle = C.cityBlock;
  ctx.fillRect(-fillSize / 2, -fillSize / 2, fillSize, fillSize);

  // 3b. Roads + sidewalks
  const { gridMinX, gridMaxX, gridMinZ, gridMaxZ, occupiedX, occupiedZ } = bounds;
  const occX   = new Set(occupiedX);
  const occZ   = new Set(occupiedZ);
  const roadHW = (ROAD_W / 2) * scale;
  const swW    = Math.max(0.8, 1.3 * scale);

  const drawRoad = (p0: [number,number], p1: [number,number]) => {
    const len   = Math.hypot(p1[0]-p0[0], p1[1]-p0[1]);
    const angle = Math.atan2(p1[1]-p0[1], p1[0]-p0[0]);
    ctx.save();
    ctx.translate((p0[0]+p1[0])/2, (p0[1]+p1[1])/2);
    ctx.rotate(angle);
    ctx.fillStyle = C.sidewalk;
    ctx.fillRect(-len/2, -roadHW - swW, len, swW);
    ctx.fillRect(-len/2,  roadHW,       len, swW);
    ctx.fillStyle = C.road;
    ctx.fillRect(-len/2, -roadHW, len, roadHW * 2);
    ctx.restore();
  };

  for (let gx = gridMinX; gx < gridMaxX; gx++) {
    if (!occX.has(gx) && !occX.has(gx+1)) continue;
    const rx = (gx + 0.5) * CELL_SIZE;
    drawRoad(W(rx, bounds.minZ - CELL_SIZE), W(rx, bounds.maxZ + CELL_SIZE));
  }
  for (let gz = gridMinZ; gz < gridMaxZ; gz++) {
    if (!occZ.has(gz) && !occZ.has(gz+1)) continue;
    const rz = (gz + 0.5) * CELL_SIZE;
    drawRoad(W(bounds.minX - CELL_SIZE, rz), W(bounds.maxX + CELL_SIZE, rz));
  }

  // 3c. Town Hall plaza
  const [thX, thZ] = W(0, 0);
  const plazaR     = 11 * scale;
  ctx.beginPath();
  ctx.arc(thX, thZ, plazaR, 0, Math.PI * 2);
  ctx.fillStyle   = C.park;
  ctx.fill();
  ctx.strokeStyle = isNight ? 'rgba(16,185,129,0.3)' : 'rgba(60,120,20,0.4)';
  ctx.lineWidth   = 1;
  ctx.stroke();

  // 3d. Town Hall Y-wings + core
  const wingLen  = 6.5 * scale;
  const wingHalf = 1.3 * scale;
  const coreR    = 2.2 * scale;
  for (let i = 0; i < 3; i++) {
    const a = (i * 2 * Math.PI) / 3 - Math.PI / 2;
    ctx.save();
    ctx.translate(thX, thZ);
    ctx.rotate(a);
    ctx.fillStyle = isNight ? 'rgba(255,255,255,0.75)' : 'rgba(200,160,40,0.9)';
    ctx.fillRect(-wingHalf, -wingLen, wingHalf * 2, wingLen);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(thX, thZ, coreR, 0, Math.PI * 2);
  ctx.fillStyle   = isNight ? '#d8e8ff' : '#d4a820';
  ctx.strokeStyle = isNight ? 'rgba(220,235,255,0.9)' : '#c0901a';
  ctx.lineWidth   = 0.5;
  ctx.fill();
  ctx.stroke();

  // 3e. Trees
  ctx.fillStyle = C.tree;
  for (const tree of trees) {
    if (!tree?.position) continue;
    const [tx, tz] = W(tree.position[0], tree.position[2]);
    ctx.beginPath();
    ctx.arc(tx, tz, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3f. Buildings
  for (const b of buildings) {
    if (!b?.position || b.isLandmark) continue;
    const [bx, bz] = W(b.position[0], b.position[2]);
    const bw = b.width * scale;
    const bd = b.depth * scale;
    const col = LANGUAGE_COLORS[b.repo.language ?? ''] ?? '#607080';
    const [r, g, bl] = hexToRgb(col);

    ctx.fillStyle   = `rgba(${r},${g},${bl},${C.bldOp})`;
    ctx.strokeStyle = C.outline;
    ctx.lineWidth   = 0.5;
    ctx.fillRect(bx - bw/2, bz - bd/2, bw, bd);
    ctx.strokeRect(bx - bw/2, bz - bd/2, bw, bd);

    if (b.id === selectedId) {
      ctx.strokeStyle = accentColor;
      ctx.lineWidth   = 2;
      ctx.strokeRect(bx - bw/2 - 2, bz - bd/2 - 2, bw + 4, bd + 4);
    }
  }

  // 3g. Vehicles
  for (const v of vehicles) {
    const roadLen = v.roadEnd - v.roadStart;
    if (roadLen <= 0) continue;
    const initOff = v.direction[0] !== 0
      ? v.startPosition[0] - v.roadStart
      : v.startPosition[2] - v.roadStart;
    const dist   = ((initOff + v.speed * elapsedSec) % roadLen + roadLen) % roadLen;
    const travel = v.roadStart + dist;
    const wx = v.direction[0] !== 0 ? travel : v.startPosition[0];
    const wz = v.direction[2] !== 0 ? travel : v.startPosition[2];
    const [vx, vz] = W(wx, wz);
    const [r, g, b] = hexToRgb(v.color.startsWith('#') ? v.color : '#c0c0c0');
    ctx.beginPath();
    ctx.ellipse(vx, vz, v.type === 'bus' ? 3 : 2, v.type === 'bus' ? 2 : 1.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${r},${g},${b},0.9)`;
    ctx.fill();
  }

  ctx.restore(); // end rotating world layer

  // ── 4. Camera / player arrow (stationary, always at centre, pointing up) ──
  //      Clean white GTA Vice City-style arrow — no circle overlay.
  ctx.save();
  ctx.translate(half, half);
  if (northUp) ctx.rotate(camAngle); // in north-up mode, arrow rotates to show heading
  ctx.beginPath();
  ctx.moveTo(0, -8);      // tip
  ctx.lineTo(-4, 4);      // bottom-left
  ctx.lineTo(0, 1);       // notch
  ctx.lineTo(4, 4);       // bottom-right
  ctx.closePath();
  ctx.fillStyle   = '#fff';
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth   = 1;
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // ── 5. Subtle radar rings ─────────────────────────────────────────────────
  for (const rr of [R * 0.4, R * 0.75]) {
    ctx.beginPath();
    ctx.arc(half, half, rr, 0, Math.PI * 2);
    ctx.strokeStyle = isNight ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)';
    ctx.lineWidth   = 0.5;
    ctx.stroke();
  }

  // ── 6. N indicator — moves on circumference as camera rotates ─────────────
  //   GTA mode: N rotates opposite to camera. Camera heading = camAngle,
  //   so N's angle on the circumference = -camAngle (measured from top).
  //   North-up mode: N stays at the top (angle = 0).
  const northAngle = northUp ? 0 : -camAngle;
  const nDist      = R - 11;
  // Position on circle: sin gives X offset, -cos gives Y offset (top = 0)
  const nX         = half + nDist * Math.sin(northAngle);
  const nY         = half - nDist * Math.cos(northAngle);
  ctx.font          = 'bold 10px monospace';
  ctx.textAlign     = 'center';
  ctx.textBaseline  = 'middle';
  ctx.fillStyle     = isNight ? 'rgba(255,255,255,0.88)' : 'rgba(0,0,0,0.72)';
  ctx.fillText('N', nX, nY);

  ctx.restore(); // end circular clip

  // ── 7. Outer ring (outside clip, always a complete circle) ────────────────
  ctx.beginPath();
  ctx.arc(half, half, R, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth   = 1.5;
  ctx.stroke();
}

// ─── Component ────────────────────────────────────────────────────────────────

export function MiniMap() {
  const cityLayout       = useCityStore(s => s.cityLayout);
  const theme            = useCityStore(s => s.theme);
  const selectedBuilding = useCityStore(s => s.selectedBuilding);
  const selectBuilding   = useCityStore(s => s.selectBuilding);
  const setCameraTarget  = useCityStore(s => s.setCameraTarget);
  const setShowTownHall  = useCityStore(s => s.setShowTownHall);

  const [northUp,  setNorthUp]  = useState(false);  // false = GTA rotating mode
  const [expanded, setExpanded] = useState(false);

  const canvasRef    = useRef<HTMLCanvasElement>(null);
  const expCanvasRef = useRef<HTMLCanvasElement>(null);
  const zoomRef      = useRef(1);
  const startTimeRef = useRef(Date.now());
  const containerRef    = useRef<HTMLDivElement>(null);
  const expContainerRef = useRef<HTMLDivElement>(null);

  // Live ref: RAF loop reads current React state without re-binding
  const liveReact = useRef({ cityLayout, theme, selectedBuilding, expanded, northUp });
  liveReact.current = { cityLayout, theme, selectedBuilding, expanded, northUp };

  // ── RAF loop ──────────────────────────────────────────────────────────────
  useEffect(() => {
    let rafId: number;
    const loop = () => {
      const { cityLayout: lay, theme: t, selectedBuilding: sel,
              expanded: exp, northUp: nu } = liveReact.current;
      if (!lay) { rafId = requestAnimationFrame(loop); return; }

      const camAngle = liveCamera.angle;
      const targetX  = liveCamera.targetX;
      const targetZ  = liveCamera.targetZ;
      const elapsed  = (Date.now() - startTimeRef.current) / 1000;
      const zoom     = zoomRef.current;

      if (canvasRef.current) {
        drawFrame(canvasRef.current, lay, camAngle, targetX, targetZ,
          zoom, nu, t.isNight, t.accentColor, sel?.id ?? null, elapsed, SIZE);
      }
      if (exp && expCanvasRef.current) {
        drawFrame(expCanvasRef.current, lay, camAngle, targetX, targetZ,
          zoom, nu, t.isNight, t.accentColor, sel?.id ?? null, elapsed, EXP_SIZE);
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []); // runs once; reads everything via refs

  // ── Scroll-wheel zoom (main minimap) ───────────────────────────────────────
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const handler = (e: WheelEvent) => {
      e.preventDefault();
      zoomRef.current = Math.max(0.5, Math.min(5, zoomRef.current * (e.deltaY < 0 ? 1.2 : 0.83)));
    };
    el.addEventListener('wheel', handler, { passive: false });
    return () => el.removeEventListener('wheel', handler);
  }, []);

  // ── Scroll-wheel zoom (expanded minimap) ──────────────────────────────────
  useEffect(() => {
    const el = expContainerRef.current;
    if (!el) return;
    const handler = (e: WheelEvent) => {
      e.preventDefault();
      zoomRef.current = Math.max(0.5, Math.min(5, zoomRef.current * (e.deltaY < 0 ? 1.2 : 0.83)));
    };
    el.addEventListener('wheel', handler, { passive: false });
    return () => el.removeEventListener('wheel', handler);
  }, [expanded]);

  // ── Click: reverse GTA transform → world coords → fly / select ───────────
  const handleClick = useCallback((
    e: React.MouseEvent<HTMLDivElement>,
    size: number,
  ) => {
    const lay = liveReact.current.cityLayout;
    if (!lay) return;
    const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
    
    // Get click position in logical (CSS) pixels relative to container
    const cx   = e.clientX - rect.left;
    const cy   = e.clientY - rect.top;
    
    // Normalize to logical canvas size (rect gives CSS size, which should equal `size`)
    // This handles the case where the container's CSS size differs from `size`
    const scaleX = size / rect.width;
    const scaleY = size / rect.height;
    const lx = cx * scaleX;
    const ly = cy * scaleY;
    
    const half = size / 2;

    // Reverse: canvas → layer (before rotation)
    const dx = lx - half;
    const dy = ly - half;
    const nu = liveReact.current.northUp;
    const ca = liveCamera.angle;
    const scale = (size * 0.9) / Math.max(
      lay.bounds.maxX - lay.bounds.minX + CELL_SIZE * 4,
      lay.bounds.maxZ - lay.bounds.minZ + CELL_SIZE * 4,
    ) * zoomRef.current;

    // Rotate dx,dy back by camAngle to get world-layer coords
    const angle = nu ? 0 : ca;
    const c = Math.cos(angle), s = Math.sin(angle);
    const ldx = dx * c - dy * s;
    const ldz = dx * s + dy * c;

    const wx = liveCamera.targetX + ldx / scale;
    const wz = liveCamera.targetZ + ldz / scale;

    // Check building hit using actual rectangular footprint
    for (const b of lay.buildings) {
      const halfW = b.width / 2;
      const halfD = b.depth / 2;
      const inX = wx >= b.position[0] - halfW && wx <= b.position[0] + halfW;
      const inZ = wz >= b.position[2] - halfD && wz <= b.position[2] + halfD;
      if (inX && inZ) {
        if (b.isLandmark) { setShowTownHall(true); }
        else { selectBuilding(b); setCameraTarget([b.position[0], 0, b.position[2]]); }
        return;
      }
    }
    setCameraTarget([wx, 0, wz]);
  }, [selectBuilding, setCameraTarget, setShowTownHall]);

  // ── Double-click: reset zoom ──────────────────────────────────────────────
  const onDoubleClick = useCallback(() => { zoomRef.current = 1; }, []);

  if (!cityLayout) return null;

  return (
    <>
      {/* ── Main minimap ──────────────────────────────────────────────────── */}
      <div className="absolute bottom-6 left-4 no-select animate-fade-in"
           style={{ zIndex: 10, position: 'absolute' }}>

        {/* Metallic conic outer ring */}
        <div style={{
          width: SIZE, height: SIZE, borderRadius: '50%', position: 'relative',
          background: 'conic-gradient(from 0deg,#4a5568,#718096,#4a5568,#2d3748,#4a5568)',
          padding: 2, boxSizing: 'border-box',
        }}>
          <div ref={containerRef}
            onClick={e => handleClick(e, SIZE)}
            onDoubleClick={onDoubleClick}
            style={{
              width: '100%', height: '100%', borderRadius: '50%',
              overflow: 'hidden', cursor: 'crosshair',
            }}
          >
            <canvas ref={canvasRef} width={SIZE} height={SIZE}
              style={{ display: 'block' }} />
          </div>
        </div>

        {/* Expand button */}
        <button onClick={() => setExpanded(v => !v)} title="Expand map"
          style={{
            position: 'absolute', right: -4, top: -4,
            width: 22, height: 22, borderRadius: '50%',
            border: '1px solid rgba(255,255,255,0.25)',
            background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)',
            color: '#fff', fontSize: 11, cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>🗺</button>

        {/* GTA / North-up toggle */}
        <button onClick={() => setNorthUp(v => !v)}
          title={northUp ? 'GTA rotating mode' : 'North-up mode'}
          style={{
            position: 'absolute', left: '50%', bottom: -4,
            transform: 'translateX(-50%)',
            width: 22, height: 22, borderRadius: '50%',
            border: `1px solid ${!northUp ? theme.accentColor : 'rgba(255,255,255,0.25)'}`,
            background: !northUp ? theme.accentColor + '33' : 'rgba(0,0,0,0.5)',
            backdropFilter: 'blur(4px)',
            color: '#fff', fontSize: 11, cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>{northUp ? '↺' : '🧭'}</button>

      </div>

      {/* ── Expanded overlay ──────────────────────────────────────────────── */}
      {expanded && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 200,
          background: 'rgba(0,0,0,0.78)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 24,
        }} onClick={e => { if (e.target === e.currentTarget) setExpanded(false); }}>

          <button onClick={() => setExpanded(false)} style={{
            position: 'absolute', top: 20, right: 20,
            width: 32, height: 32, borderRadius: '50%',
            background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.3)',
            color: '#fff', fontSize: 16, cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>✕</button>

          <div ref={expContainerRef} style={{
            borderRadius: '50%', overflow: 'hidden',
            width: EXP_SIZE, height: EXP_SIZE, flexShrink: 0,
            boxShadow: '0 0 60px rgba(0,0,0,0.8)',
            border: '2px solid rgba(255,255,255,0.15)',
            cursor: 'crosshair',
          }} onClick={e => handleClick(e as unknown as React.MouseEvent<HTMLDivElement>, EXP_SIZE)}
             onDoubleClick={onDoubleClick}>
            <canvas ref={expCanvasRef} width={EXP_SIZE} height={EXP_SIZE}
              style={{ display: 'block' }} />
          </div>

          {/* Language legend */}
          <div style={{
            background: 'rgba(10,16,26,0.85)', backdropFilter: 'blur(8px)',
            border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12,
            padding: '16px 20px', minWidth: 200,
            maxHeight: EXP_SIZE, overflowY: 'auto',
          }}>
            <div style={{ color:'#fff', fontWeight:700, fontSize:14, marginBottom:14, fontFamily:'monospace' }}>
              Languages
            </div>
            {cityLayout.stats.languageBreakdown.map(({ language, count, color }) => (
              <div key={language} style={{ display:'flex', alignItems:'center', gap:8, marginBottom:8 }}>
                <div style={{ width:12, height:12, borderRadius:3, background:color, flexShrink:0 }} />
                <span style={{ color:'#ccc', fontSize:13, flex:1, fontFamily:'monospace' }}>{language}</span>
                <span style={{ color:'#666', fontSize:12, fontFamily:'monospace' }}>{count}</span>
              </div>
            ))}
            <div style={{ marginTop:16, paddingTop:12, borderTop:'1px solid rgba(255,255,255,0.08)',
                          color:'#888', fontSize:11, fontFamily:'monospace' }}>
              {cityLayout.stats.totalBuildings} buildings
              {cityLayout.stats.hiddenRepos > 0 && ` · +${cityLayout.stats.hiddenRepos} hidden`}
            </div>
            <div style={{ color:'#666', fontSize:10, fontFamily:'monospace', marginTop:6 }}>
              Scroll to zoom · Double-click to reset
            </div>
          </div>
        </div>
      )}
    </>
  );
}
