import { useState, useRef, useCallback } from 'react';
import { useCityStore } from '../../store/store';
import { THEMES } from '../../lib/themes';

export function Toolbar() {
  const { theme, setTheme, toggleStats, showStats, toggleUI, showUI, username, setView, setSearchQuery, searchQuery } = useCityStore();
  const [showThemes, setShowThemes] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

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
      // Brief visual feedback handled by OS/browser
    });
  }, [username]);

  if (!showUI) {
    return (
      <button
        onClick={toggleUI}
        className="absolute top-4 right-4 glass-light w-9 h-9 rounded-lg flex items-center justify-center text-city-muted hover:text-white transition-colors text-sm"
        title="Show UI"
      >👁</button>
    );
  }

  return (
    <div className="absolute top-4 right-4 flex flex-col gap-2 no-select">
      {/* Search bar */}
      {showSearch && (
        <div className="glass rounded-lg px-3 py-2 flex items-center gap-2 animate-fade-in">
          <span className="text-city-muted text-sm">🔍</span>
          <input
            ref={searchRef}
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search repos…"
            className="bg-transparent text-white text-sm outline-none w-40 placeholder-city-muted"
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery('')} className="text-city-muted hover:text-white text-xs">✕</button>
          )}
        </div>
      )}

      {/* Theme picker */}
      {showThemes && (
        <div className="glass rounded-xl p-3 w-56 animate-fade-in">
          <p className="text-city-muted text-[10px] uppercase tracking-wider mb-2">Theme</p>
          <div className="grid grid-cols-2 gap-1.5">
            {THEMES.map(t => (
              <button
                key={t.id}
                onClick={() => { setTheme(t); setShowThemes(false); }}
                className={`flex items-center gap-2 px-2.5 py-2 rounded-lg text-left transition-colors text-xs
                  ${theme.id === t.id ? 'bg-white/15 text-white' : 'text-city-muted hover:bg-white/8 hover:text-white'}`}
              >
                <span>{t.emoji}</span>
                <span className="truncate">{t.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Button strip */}
      <div className="glass rounded-xl p-1.5 flex flex-col gap-1">
        {[
          { icon: '🏠', title: 'Back to home',    action: () => setView('landing')          },
          { icon: '🔍', title: 'Search repos',    action: handleSearchToggle                },
          { icon: '🎨', title: 'Change theme',    action: () => setShowThemes(s => !s)       },
          { icon: '📊', title: `${showStats ? 'Hide' : 'Show'} stats`, action: toggleStats },
          { icon: '📸', title: 'Screenshot',      action: handleScreenshot                   },
          { icon: '🔗', title: 'Copy share link', action: handleShare                        },
          { icon: '👁', title: 'Hide UI',         action: toggleUI                           },
        ].map(({ icon, title, action }) => (
          <button
            key={title}
            onClick={action}
            title={title}
            className="w-9 h-9 flex items-center justify-center rounded-lg text-city-muted hover:text-white hover:bg-white/10 transition-colors text-sm"
          >
            {icon}
          </button>
        ))}
      </div>
    </div>
  );
}
