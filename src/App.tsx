import { useEffect } from 'react';
import { useCityStore, initFromUrl } from './store/store';
import { LandingPage } from './components/LandingPage';
import { LoadingScreen } from './components/ui/LoadingScreen';
import { CityScene } from './components/CityScene';
import { StatsPanel } from './components/ui/StatsPanel';
import { BuildingModal } from './components/ui/BuildingModal';
import { Toolbar } from './components/ui/Toolbar';
import { HoverTooltip } from './components/ui/HoverTooltip';

function CityView() {
  return (
    <div className="relative w-full h-full">
      <CityScene />
      <StatsPanel />
      <HoverTooltip />
      <BuildingModal />
      <Toolbar />
    </div>
  );
}

export default function App() {
  const { view } = useCityStore();

  useEffect(() => {
    initFromUrl();
  }, []);

  return (
    <div className="w-screen h-screen bg-city-bg overflow-hidden">
      {view === 'landing' && <LandingPage />}
      {view === 'loading' && <LoadingScreen />}
      {view === 'city'    && <CityView />}
    </div>
  );
}
