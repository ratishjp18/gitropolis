import { useCityStore } from '../../store/store';
import { Logo } from './Logo';

export function LoadingScreen() {
  const { loadingProgress, loadingMessage, username } = useCityStore();

  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center bg-city-bg z-50">
      {/* Logo */}
      <div className="mb-10 text-center animate-fade-in">
        <div className="flex justify-center mb-3">
          <Logo size={48} showText={false} />
        </div>
        <h1 className="text-4xl font-bold tracking-tight mb-1">
          <span className="text-white">Git</span>
          <span className="text-gradient">ropolis</span>
        </h1>
        <p className="text-city-muted text-sm font-mono mt-1">
          Building <span className="text-city-accent">@{username}</span>'s city
        </p>
      </div>

      {/* Animated city silhouette */}
      <div className="mb-10 flex items-end gap-1 h-20">
        {[6, 14, 9, 18, 7, 12, 20, 8, 15, 10, 17, 6, 11, 16, 8].map((h, i) => (
          <div
            key={i}
            className="w-3 bg-city-accent/30 rounded-t-sm transition-all duration-700"
            style={{
              height: `${(h / 20) * loadingProgress}%`,
              opacity: loadingProgress > i * 6 ? 1 : 0.2,
              transitionDelay: `${i * 40}ms`,
              boxShadow: loadingProgress > i * 6 ? '0 0 8px rgba(16,185,129,0.4)' : 'none',
            }}
          />
        ))}
      </div>

      {/* Progress bar */}
      <div className="w-64 mb-4">
        <div className="h-0.5 bg-city-border rounded-full overflow-hidden">
          <div
            className="h-full bg-city-accent rounded-full transition-all duration-500"
            style={{ width: `${loadingProgress}%` }}
          />
        </div>
      </div>

      {/* Message */}
      <p className="text-city-muted text-sm font-mono animate-pulse-glow">
        {loadingMessage}
      </p>
    </div>
  );
}
