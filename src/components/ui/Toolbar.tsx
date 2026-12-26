import { useState, useRef, useCallback, useMemo } from 'react';
import { useCityStore } from '../../store/store';
import type { BuildingData } from '../../types';

export function Toolbar() {
  const { theme, toggleTheme, toggleStats, showStats, toggleUI, showUI,
          username, setView, setSearchQuery, searchQuery,
          viewMode, setViewMode, setRawCameraTarget, setStreetEntryPos,
          streetEntryPos, cameraPos, triggerCameraReset,
          weather, setWeather, cityLayout, selectBuilding, setCameraTarget } = useCityStore();

  const [showSearch, setShowSearch] = useState(false);
  const [copied, setCopied]         = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const isDark    = theme.id === 'dark';
  const isStreet  = viewMode === 'street';

  const handleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  const handleSearchToggle = useCallback(() => {
    setShowSearch(s => {
      if (!s) setTimeout(() => searchRef.current?.focus(), 50);
      else setSearchQuery('');
      return !s;
    });
  }, [setSearchQuery]);

  const handleScreenshot = useCallback(() => {
    const canvas = document.querySelector('canvas');
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `gitropolis-${username}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }, [username]);

  const handleShare = useCallback(() => {
    const url = new URL(window.location.href);
    url.searchParams.set('user', username);
    navigator.clipboard.writeText(url.toString()).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [username]);

  // Search results (up to 6 matches)
  const searchMatches = useMemo<BuildingData[]>(() => {
    if (!cityLayout || searchQuery.length < 2) return [];
    const q = searchQuery.toLowerCase();
    return cityLayout.buildings
      .filter(b => !b.isLandmark && b.repo.name.toLowerCase().includes(q))
      .slice(0, 6);
  }, [cityLayout, searchQuery]);

  const flyToBuilding = useCallback((b: BuildingData) => {
    const [bx, , bz] = b.position;
    setCameraTarget([bx, 0, bz]);
    selectBuilding(b);
    setShowSearch(false);
    setSearchQuery('');
  }, [setCameraTarget, selectBuilding, setSearchQuery]);

  // Enter street: save where we came from, fly to a street-level position near origin
  const handleStreetToggle = useCallback(() => {
    if (isStreet) {
      // Exit: fly back to saved position
      // Exit: camera already snapped to entry pos by StreetWalker's useLayoutEffect
      setViewMode('orbital');
    } else {
      // Enter: save current pos, fly to street level
      setStreetEntryPos([...cameraPos]);
      setRawCameraTarget([cameraPos[0], 1.9, cameraPos[2]]);
      setViewMode('street');
    }
  }, [isStreet, cameraPos, streetEntryPos, setViewMode, setRawCameraTarget, setStreetEntryPos]);

  if (!showUI) {
    return (
      <button onClick={toggleUI}
        className="absolute top-4 right-4 glass rounded-lg px-3 py-2 flex items-center gap-2 text-city-muted hover:text-white transition-colors text-xs">
        <span>👁</span><span>Show UI</span>
      </button>
    );
  }

  const weatherIcon  = weather === 'auto' ? '🔄' : weather === 'sunny' ? '☀️' : weather === 'cloudy' ? '⛅' : weather === 'rain' ? '🌧' : weather === 'storm' ? '⛈️' : weather === 'snow' ? '❄️' : weather === 'fog' ? '🌫' : '🏜️';
  const weatherLabel = weather === 'auto' ? 'Auto' : weather === 'sunny' ? 'Sunny' : weather === 'cloudy' ? 'Cloudy' : weather === 'rain' ? 'Rain' : weather === 'storm' ? 'Storm' : weather === 'snow' ? 'Snow' : weather === 'fog' ? 'Fog' : 'Sandstorm';
  
  const cycleWeather = () => {
    const order: typeof weather[] = ['auto', 'sunny', 'cloudy', 'rain', 'storm', 'snow', 'fog', 'sandstorm'];
    const idx = order.indexOf(weather);
    setWeather(order[(idx + 1) % order.length]);
  };

  const buttons = [
    { icon: '🏠', label: 'Home',    desc: 'Back to home',         action: () => setView('landing'),           active: false         },
    { icon: '⛶',  label: 'Fullscreen', desc: 'Toggle fullscreen', action: handleFullscreen, active: false },
    { icon: '⌂',  label: 'Reset',   desc: 'Reset camera to overview', action: triggerCameraReset,              active: false         },
    { icon: '🔍', label: 'Search',  desc: 'Search repos',         action: handleSearchToggle,                 active: showSearch    },
    { icon: isDark ? '☀️' : '🌙', label: isDark ? 'Day' : 'Night', desc: 'Toggle day/night', action: toggleTheme, active: false      },
    { icon: '🚶', label: isStreet ? 'Exit Street' : 'Street', desc: isStreet ? 'Return to overview' : 'Street-level view',
      action: handleStreetToggle, active: isStreet },
    { icon: weatherIcon, label: weatherLabel, desc: 'Cycle weather',
      action: cycleWeather,
      active: weather !== 'sunny' },
    { icon: '📸', label: 'Screenshot', desc: 'Download city image', action: handleScreenshot, active: false },
    { icon: copied ? '✅' : '🔗', label: copied ? 'Copied!' : 'Share', desc: 'Copy link', action: handleShare, active: copied },
    { icon: '👁', label: 'Hide UI', desc: 'Fullscreen view',       action: toggleUI,                          active: false         },
  ];

  return (
    <div className="absolute top-4 right-4 flex flex-col gap-2 no-select overflow-y-auto max-h-[calc(100vh-2rem)]" style={{ zIndex: 10 }}>
      {showSearch && (
        <div className="flex flex-col gap-1 animate-fade-in w-56">
          <div className="glass rounded-xl px-3 py-2.5 flex items-center gap-2">
            <span className="text-city-muted text-sm flex-shrink-0">🔍</span>
            <input ref={searchRef} value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search repos…"
              className="bg-transparent text-white text-sm outline-none flex-1" />
            {searchQuery && <button onClick={() => setSearchQuery('')} className="text-city-muted hover:text-white text-xs">✕</button>}
          </div>
          {searchMatches.length > 0 && (
            <div className="glass rounded-xl overflow-hidden">
              {searchMatches.map(b => (
                <button key={b.id} onClick={() => flyToBuilding(b)}
                  className="flex items-center gap-2 w-full px-3 py-2 hover:bg-white/10 transition-colors text-left border-b border-white/[0.05] last:border-0">
                  <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: b.style.accentColor ?? '#888' }} />
                  <span className="text-white text-xs truncate flex-1">{b.repo.name}</span>
                  <span className="text-city-muted text-[10px] flex-shrink-0">{b.repo.language ?? '—'}</span>
                </button>
              ))}
              <p className="text-city-muted text-[9px] text-center py-1">
                {searchMatches.length} result{searchMatches.length !== 1 ? 's' : ''}
              </p>
            </div>
          )}
          {searchQuery.length > 1 && searchMatches.length === 0 && (
            <div className="glass rounded-xl px-3 py-2 text-center text-city-muted text-xs">No repos matched</div>
          )}
        </div>
      )}

      {isStreet && (
        <div className="glass rounded-lg px-3 py-2 animate-fade-in w-44">
          <p className="text-city-muted text-[10px] text-center leading-relaxed">
            <span className="text-white font-mono">W A S D</span> or <span className="text-white font-mono">↑↓←→</span> to walk<br />
            Mouse drag to look around<br />
            Click street to teleport
          </p>
        </div>
      )}

      <div className="glass rounded-2xl p-2 flex flex-col gap-0.5 w-44 max-h-[70vh] overflow-y-auto">
        <div className="px-2 py-1.5 mb-1 border-b border-white/[0.06] sticky top-0 bg-city-surface/80 backdrop-blur-sm rounded-t-xl">
          <p className="text-[10px] uppercase tracking-widest text-city-muted font-medium">Controls</p>
        </div>
        {buttons.map(({ icon, label, desc, action, active }) => (
          <button key={label} onClick={action} title={desc}
            className={`flex items-center gap-3 w-full px-2.5 py-2 rounded-xl transition-all duration-150 text-left
              ${active ? 'bg-white/10 text-white' : 'text-city-muted hover:text-white hover:bg-white/8'}`}>
            <span className="text-sm w-5 text-center flex-shrink-0">{icon}</span>
            <span className="text-xs font-medium leading-none">{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
