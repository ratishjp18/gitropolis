/**
 * Shared traffic signal timing used by both TrafficSignals (rendering)
 * and Vehicles (stopping logic).
 *
 * Cycle = 15 s total:
 *   Green  : 0.000 – 0.433  (6.5 s)
 *   Yellow : 0.433 – 0.533  (1.5 s)
 *   Red    : 0.533 – 0.967  (6.5 s)
 *   Yellow : 0.967 – 1.000  (0.5 s)
 *
 * phaseOffset 0.0 → E-W roads (green first)
 * phaseOffset 0.5 → N-S roads (starts red while E-W is green)
 */
export const SIGNAL_PERIOD = 15.0;

export type SignalState = 'green' | 'yellow' | 'red';

export function getSignalState(phaseOffset: number, elapsedTime: number): SignalState {
  const phase = ((elapsedTime / SIGNAL_PERIOD) + phaseOffset) % 1.0;
  if (phase < 0.433) return 'green';
  if (phase < 0.533) return 'yellow';
  if (phase < 0.967) return 'red';
  return 'yellow';
}

/** How fast a vehicle should go given its proximity to the next red signal. */
export function speedMultiplier(
  posAlongAxis: number,
  intersections: number[],
  isEWRoad: boolean,
  elapsedTime: number,
): number {
  const STOP_DIST  = 3.2; // units before intersection centre to stop
  const DECEL_DIST = 7.0; // units before stop-line to begin braking
  const phaseOffset = isEWRoad ? 0 : 0.5;

  for (const iPos of intersections) {
    const dist = iPos - posAlongAxis; // positive = still ahead
    if (dist > 0 && dist < STOP_DIST + DECEL_DIST) {
      const state = getSignalState(phaseOffset, elapsedTime);
      if (state === 'red') {
        if (dist <= STOP_DIST) return 0;
        return (dist - STOP_DIST) / DECEL_DIST; // 0 → 1 smoothly
      }
      if (state === 'yellow' && dist <= STOP_DIST + 1.5) {
        return 0;
      }
    }
  }
  return 1.0;
}
