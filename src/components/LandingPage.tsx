import { useState, useEffect, KeyboardEvent, Suspense, useMemo } from 'react';
import { Logo } from './ui/Logo';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { useCityStore } from '../store/store';
import { generateDemoCity } from '../lib/cityGenerator';
import { DEFAULT_THEME } from '../lib/themes';
import { Building } from './city/Building';
import { CityEnvironment } from './city/CityEnvironment';
import { Ground } from './city/Ground';

function DemoCity() {
  const layout = useMemo(() => generateDemoCity(), []);
  return (
    <group>
      <CityEnvironment theme={DEFAULT_THEME} />
      <Ground theme={DEFAULT_THEME} bounds={layout.bounds} />
      {layout.buildings.map(b => (
        <Building
          key={b.id}
          data={b}
          theme={DEFAULT_THEME}
          isSelected={false}
          isHighlighted={false}
          onHover={() => {}}
          onClick={() => {}}
        />
      ))}
    </group>
  );
}

export function LandingPage() {
  const { loadProfile, error, clearError } = useCityStore();
  const [username, setUsername] = useState('');
  const [focused, setFocused] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 100);
    return () => clearTimeout(t);
  }, []);

  const handleExplore = () => {
    if (!username.trim()) return;
    loadProfile(username.trim());
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') handleExplore();
  };

  const examples = ['torvalds', 'gaearon', 'sindresorhus', 'yyx990803', 'ratishjp18'];

  return (
    <div className="relative w-full h-full overflow-hidden">
      {/* 3-D Background city */}
      <div className="absolute inset-0">
        <Canvas
          gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, outputColorSpace: THREE.SRGBColorSpace }}
          camera={{ position: [40, 50, 70], fov: 50 }}
          style={{ background: DEFAULT_THEME.sky }}
        >
          <fog attach="fog" args={[DEFAULT_THEME.fog, 40, 180]} />
          <Suspense fallback={null}>
            <DemoCity />
            <OrbitControls
              autoRotate
              autoRotateSpeed={0.4}
              enableZoom={false}
              enablePan={false}
              minPolarAngle={Math.PI / 5}
              maxPolarAngle={Math.PI / 2.8}
              target={[0, 2, 0]}
            />
          </Suspense>
        </Canvas>
      </div>

      {/* Gradient overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-city-bg via-city-bg/70 to-transparent pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-r from-city-bg/60 via-transparent to-city-bg/60 pointer-events-none" />

      {/* Content */}
      <div
        className="absolute inset-0 flex flex-col items-center justify-center px-4"
        style={{ opacity: mounted ? 1 : 0, transition: 'opacity 0.8s ease' }}
      >
        {/* Badge */}
        <div className="mb-6 flex items-center gap-2 glass-light px-3 py-1.5 rounded-full text-xs text-city-muted">
          <span className="w-1.5 h-1.5 rounded-full bg-city-accent animate-pulse" />
          <span>Interactive 3D GitHub City Generator</span>
        </div>

        {/* Logo + Headline */}
        <div className="mb-3 flex justify-center">
          <Logo size={56} showText={false} />
        </div>

        <h1 className="text-6xl sm:text-7xl font-bold text-center leading-none mb-3">
          <span className="text-white">Git</span>
          <span className="text-gradient">ropolis</span>
        </h1>

        <p className="text-city-muted text-lg text-center mb-2">Every commit builds a city.</p>
        <p className="text-city-muted/70 text-sm text-center mb-10 max-w-sm">
          Your repositories become skyscrapers. Your activity shapes the skyline.
        </p>

        {/* Input */}
        <div className="w-full max-w-md mb-4">
          <div
            className="flex items-center rounded-2xl transition-all duration-200"
            style={{
              background: 'rgba(255,255,255,0.06)',
              border: `1px solid ${focused ? 'rgba(16,185,129,0.7)' : 'rgba(255,255,255,0.12)'}`,
              boxShadow: focused ? '0 0 0 3px rgba(16,185,129,0.12), inset 0 1px 0 rgba(255,255,255,0.05)' : 'inset 0 1px 0 rgba(255,255,255,0.04)',
            }}
          >
            <span className="pl-4 pr-1 text-sm font-mono whitespace-nowrap flex-shrink-0 select-none" style={{ color: 'rgba(255,255,255,0.3)' }}>
              github.com/
            </span>
            <input
              type="text"
              value={username}
              onChange={e => { setUsername(e.target.value); if (error) clearError(); }}
              onKeyDown={handleKeyDown}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              placeholder="username"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              className="flex-1 bg-transparent py-4 px-2 text-white text-sm font-mono outline-none"
              style={{ caretColor: '#10B981' }}
            />
            <div className="p-1.5 flex-shrink-0">
              <button
                onClick={handleExplore}
                className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-all duration-150 active:scale-95"
                style={{
                  background: 'linear-gradient(135deg, #10B981, #059669)',
                  opacity: username.trim() ? 1 : 0.45,
                  cursor: username.trim() ? 'pointer' : 'default',
                  boxShadow: username.trim() ? '0 2px 12px rgba(16,185,129,0.35)' : 'none',
                }}
              >
                Build →
              </button>
            </div>
          </div>

          {error && (
            <p className="mt-2 text-red-400 text-xs text-center animate-fade-in">{error.message}</p>
          )}
        </div>

        {/* Example profiles */}
        <div className="flex flex-wrap gap-2 justify-center">
          <span className="text-city-muted text-xs">Try:</span>
          {examples.map(ex => (
            <button
              key={ex}
              onClick={() => { setUsername(ex); loadProfile(ex); }}
              className="text-xs text-city-accent/80 hover:text-city-accent transition-colors font-mono"
            >
              @{ex}
            </button>
          ))}
        </div>
      </div>

      {/* Footer */}
      <div className="absolute bottom-4 left-0 right-0 flex justify-center">
        <p className="text-city-muted/40 text-xs">
          Built with Three.js · React · GitHub API
        </p>
      </div>
    </div>
  );
}
