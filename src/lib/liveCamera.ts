/**
 * Module-level mutable object written by CameraTracker (inside R3F canvas)
 * every animation frame. The minimap RAF loop reads it directly — no React
 * state, no re-renders, no stale closures, true 60 fps synchronisation.
 */
export const liveCamera = {
  x:       0,
  y:       0,
  z:       0,
  angle:   0,   // atan2(dir.x, dir.z) — camera heading in world space
  targetX: 0,   // OrbitControls target X (ground focus point)
  targetZ: 0,   // OrbitControls target Z
};
