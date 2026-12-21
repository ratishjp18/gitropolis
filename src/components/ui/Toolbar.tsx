import { useState, useRef, useCallback } from 'react';
import { useCityStore } from '../../store/store';
import { THEMES } from '../../lib/themes';

export function Toolbar() {
  const { theme, setTheme, toggleStats, showStats, toggleUI, showUI, username, setView, setSearchQuery, searchQuery } = useCityStore();
  const [showThemes, setShowThemes] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [copied, setCopied] = useState(false);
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
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [username]);

  if (!showUI) {
    return (
      <button
        onClick={toggleUI}
        className="absolute top-4 right-4 glass rounded-lg px-3 py-2 flex items-center gap-2 text-city-muted hover:text-white transition-colors text-xs"
      >
        <span>👁</span>
        <span>Show UI</span>
      </button>
    );
  }

  const buttons = [
    { icon: '🏠', label: 'Home',       desc: 'Back to home',         action: () => setView('landing'),         active: false             },
    { icon: '🔍', label: 'Search',     desc: 'Search repositories',  action: handleSearchToggle,               active: showSearch         },
    { icon: '🎨', label: 'Theme',      desc: 'Change visual theme',  action: () => setShowThemes(s => !s),     active: showThemes         },
    { icon: '📊', label: showStats ? 'Hide Stats' : 'Stats', desc: 'Toggle stats panel', action: toggleStats, active: showStats          },
    { icon: '📸', label: 'Screenshot', desc: 'Download city image',  action: handleScreenshot,                 active: false             },
    { icon: copied ? '✅' : '🔗', label: copied ? 'Copied!' : 'Share', desc: 'Copy shareable link', action: handleShare, active: copied },
    { icon: '👁', label: 'Hide UI',    desc: 'Fullscreen city view', action: toggleUI,                         active: false             },
  ];

  return (
    <div className="absolute top-4 right-4 flex flex-col gap-2 no-select" style={{ zIndex: 10 }}>

      {/* Search bar */}
      {showSearch && (
        <div className="glass rounded-xl px-3 py-2.5 flex items-center gap-2 animate-fade-in w-56">
          <span className="text-city-muted text-sm flex-shrink-0">🔍</span>
          <input
            ref={searchRef}
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search repos…"
            className="bg-transparent text-white text-sm outline-none flex-1 placeholder-city-muted"
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery('')} className="text-city-muted hover:text-white text-xs flex-shrink-0">✕</button>
          )}
        </div>
      )}

      {/* Theme picker */}
      {showThemes && (
        <div className="glass rounded-xl p-3 w-56 animate-fade-in">
          <p className="text-city-muted text-[10px] uppercase tracking-widest mb-2.5 px-1">Visual Theme</p>
          <div className="grid grid-cols-2 gap-1.5">
            {THEMES.map(t => (
              <button
                key={t.id}
                onClick={() => { setTheme(t); setShowThemes(false); }}
                className={`flex items-center gap-2 px-2.5 py-2 rounded-lg text-left transition-all text-xs font-medium
                  ${theme.id === t.id
                    ? 'text-white'
                    : 'text-city-muted hover:text-white hover:bg-white/8'}`}
                style={theme.id === t.id ? { background: `${theme.uiAccent}22`, border: `1px solid ${theme.uiAccent}44` } : {}}
              >
                <span className="text-sm">{t.emoji}</span>
                <span className="truncate">{t.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main toolbar */}
      <div className="glass rounded-2xl p-2 flex flex-col gap-0.5 w-44">

        {/* Header */}
        <div className="px-2 py-1.5 mb-1 border-b border-white/[0.06]">
          <p className="text-[10px] uppercase tracking-widest text-city-muted font-medium">Controls</p>
        </div>

        {buttons.map(({ icon, label, desc, action, active }) => (
          <button
            key={label}
            onClick={action}
            title={desc}
            className={`flex items-center gap-3 w-full px-2.5 py-2.5 rounded-xl transition-all duration-150 group text-left
              ${active
                ? 'bg-white/10 text-white'
                : 'text-city-muted hover:text-white hover:bg-white/8'}`}
          >
            <span className="text-base w-5 text-center flex-shrink-0">{icon}</span>
            <span className="text-xs font-medium leading-none">{label}</span>
          </button>
        ))}
      </div>

    </div>
  );
}
