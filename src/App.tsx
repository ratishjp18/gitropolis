import { useEffect, useRef } from 'react';
import { useCityStore, initFromUrl } from './store/store';
import { LandingPage } from './components/LandingPage';
import { LoadingScreen } from './components/ui/LoadingScreen';
import { CityScene } from './components/CityScene';
import { StatsPanel } from './components/ui/StatsPanel';
import { BuildingModal } from './components/ui/BuildingModal';
import { Toolbar } from './components/ui/Toolbar';
import { HoverTooltip } from './components/ui/HoverTooltip';
import { MiniMap } from './components/ui/MiniMap';
import { TownHallModal } from './components/ui/TownHallModal';
import { ErrorBoundary } from './components/ErrorBoundary';

// ─── Map controls overlay: pan toggle + zoom +/− (bottom-right corner) ───────

function MapControls() {
  const setZoomDir    = useCityStore(s => s.setZoomDir);
  const panMode       = useCityStore(s => s.panMode);
  const togglePanMode = useCityStore(s => s.togglePanMode);
  const inTimer  = useRef<ReturnType<typeof setInterval> | null>(null);
  const outTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const startIn  = () => { setZoomDir('in');  inTimer.current  = setInterval(() => setZoomDir('in'),  16); };
  const startOut = () => { setZoomDir('out'); outTimer.current = setInterval(() => setZoomDir('out'), 16); };
  const stopAll  = () => {
    setZoomDir(null);
    if (inTimer.current)  { clearInterval(inTimer.current);  inTimer.current  = null; }
    if (outTimer.current) { clearInterval(outTimer.current); outTimer.current = null; }
  };

  const base = `w-10 h-10 flex items-center justify-center rounded-xl select-none
    transition-all duration-150 hover:bg-white/10 active:bg-white/20`;

  return (
    <div className="absolute bottom-5 right-5 flex flex-col gap-2 no-select" style={{ zIndex: 20 }}>
      {/* ── Zoom +/− and pan toggle ── */}
      <div className="glass rounded-2xl p-1 flex flex-col gap-0.5">
        <button className={`${base} text-xl font-light text-white/70 hover:text-white`}
          onMouseDown={startIn}  onMouseUp={stopAll} onMouseLeave={stopAll}
          onTouchStart={startIn} onTouchEnd={stopAll}
          title="Zoom in"
        >+</button>
        <div className="h-px bg-white/10 mx-1" />
        {/* − and drag side by side */}
        <div className="flex gap-0.5">
          <button className={`${base} text-xl font-light text-white/70 hover:text-white`}
            onMouseDown={startOut}  onMouseUp={stopAll} onMouseLeave={stopAll}
            onTouchStart={startOut} onTouchEnd={stopAll}
            title="Zoom out"
          >−</button>
          <button
            onClick={togglePanMode}
            title={panMode ? 'Switch to rotate mode' : 'Switch to pan / drag mode'}
            className={`${base} ${panMode ? 'bg-white/20 text-white' : 'text-white/60 hover:text-white'}`}
          >
            <svg width="15" height="15" viewBox="0 0 17 17" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8.5 1v15M1 8.5h15" />
              <path d="M8.5 1 6 3.5M8.5 1l2.5 2.5" />
              <path d="M8.5 16 6 13.5M8.5 16l2.5-2.5" />
              <path d="M1 8.5 3.5 6M1 8.5l2.5 2.5" />
              <path d="M16 8.5 13.5 6M16 8.5l-2.5 2.5" />
            </svg>
          </button>
        </div>
      </div>

    </div>
  );
}

function CityView() {
  const { cityLayout, theme } = useCityStore();
  
  if (!cityLayout) {
    console.warn('[CityView] cityLayout is null/undefined, returning null');
    return null;
  }

  return (
    <div className="relative w-full h-full">
      <CityScene layout={cityLayout} theme={theme} isPrimary />
      <HoverTooltip />
      <BuildingModal />
      <Toolbar />
      <MiniMap />
      <TownHallModal />
      <MapControls />
    </div>
  );
}

export default function App() {
  const { view } = useCityStore();

  useEffect(() => { initFromUrl(); }, []);

  return (
    <div className="w-screen h-screen bg-city-bg overflow-hidden">
      {view === 'landing' && <LandingPage />}
      {view === 'loading' && <LoadingScreen />}
      {view === 'city'    && (
        <ErrorBoundary>
          <CityView />
        </ErrorBoundary>
      )}
    </div>
  );
}
