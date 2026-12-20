import { useCityStore } from '../../store/store';
import { LANGUAGE_COLORS } from '../../lib/cityGenerator';

export function HoverTooltip() {
  const { hoveredBuilding } = useCityStore();
  if (!hoveredBuilding) return null;

  const r = hoveredBuilding.repo;
  const langColor = LANGUAGE_COLORS[r.language ?? ''] ?? '#607080';

  return (
    <div className="pointer-events-none absolute bottom-24 left-1/2 -translate-x-1/2 glass rounded-lg px-4 py-2.5 animate-fade-in no-select z-20">
      <div className="flex items-center gap-2">
        {r.language && <span className="w-2 h-2 rounded-full" style={{ background: langColor }} />}
        <span className="text-white font-medium text-sm">{r.name}</span>
        {r.stargazers_count > 0 && (
          <span className="text-city-muted text-xs">⭐ {r.stargazers_count}</span>
        )}
      </div>
      <p className="text-city-muted text-xs mt-0.5">Click to explore</p>
    </div>
  );
}
