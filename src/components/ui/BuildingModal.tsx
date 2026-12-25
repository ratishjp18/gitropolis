import { useCityStore } from '../../store/store';
import { LANGUAGE_COLORS } from '../../lib/cityGenerator';

function archetypeLabel(commits: number, isLandmark: boolean): string {
  if (isLandmark) return 'Glass Tower ✦ Landmark';
  if (commits >= 50) return 'Glass Tower';
  if (commits >= 40) return 'Art Deco';
  if (commits >= 30) return 'Podium + Tower';
  if (commits >= 20) return 'Office Block';
  if (commits >= 12) return 'Residential';
  if (commits >= 6)  return 'Industrial';
  if (commits > 0)   return 'Brutalist';
  return 'Unknown';
}

export function BuildingModal() {
  const { selectedBuilding, selectBuilding, theme, cityLayout, setRawCameraTarget } = useCityStore();
  if (!selectedBuilding) return null;

  const buildings  = cityLayout?.buildings ?? [];
  const currentIdx = buildings.findIndex(b => b.id === selectedBuilding.id);
  const prevB = currentIdx > 0 ? buildings[currentIdx - 1] : null;
  const nextB = currentIdx < buildings.length - 1 ? buildings[currentIdx + 1] : null;

  const goTo = (b: typeof prevB) => {
    if (!b) return;
    selectBuilding(b);
    setRawCameraTarget([b.position[0] + 10, 20, b.position[2] + 15]);
  };

  const r = selectedBuilding.repo;
  const langColor = LANGUAGE_COLORS[r.language ?? ''] ?? '#607080';
  const daysAgo = Math.floor((Date.now() - new Date(r.pushed_at).getTime()) / 86_400_000);
  const ageStr = daysAgo < 1 ? 'today'
    : daysAgo < 7   ? `${daysAgo}d ago`
    : daysAgo < 30  ? `${Math.round(daysAgo / 7)}w ago`
    : daysAgo < 365 ? `${Math.round(daysAgo / 30)}mo ago`
    : `${Math.round(daysAgo / 365)}y ago`;

  return (
    <div className="absolute top-4 left-4 w-64 glass rounded-xl animate-slide-up no-select z-10
                    flex flex-col"
         style={{ maxHeight: 'calc(100vh - 14rem)' }}>

      {/* ── Sticky header ─────────────────────────────────────────────────── */}
      <div className="flex items-start justify-between px-4 pt-4 pb-2 flex-shrink-0">
        <div className="flex-1 overflow-hidden pr-2">
          <div className="flex items-center gap-2 mb-0.5">
            {r.language && (
              <span className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                    style={{ background: langColor }} />
            )}
            <h3 className="text-white font-semibold text-sm truncate">{r.name}</h3>
            {r.archived && (
              <span className="text-[10px] text-orange-400 border border-orange-400/30 px-1 py-0.5 rounded flex-shrink-0">
                archived
              </span>
            )}
          </div>
          <p className="text-city-muted text-xs font-mono truncate">{r.full_name}</p>
        </div>
        <button onClick={() => selectBuilding(null)}
          className="text-city-muted hover:text-white transition-colors text-lg leading-none flex-shrink-0">×</button>
      </div>

      {/* ── Scrollable body ───────────────────────────────────────────────── */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 space-y-3 pb-2"
           style={{ scrollbarWidth: 'thin', scrollbarColor: 'rgba(255,255,255,0.15) transparent' }}>

        {/* Description — full text, no clamp */}
        {r.description && (
          <p className="text-city-text text-xs leading-relaxed">{r.description}</p>
        )}

        {/* Metrics */}
        <div className="grid grid-cols-4 gap-1.5">
          {[
            { icon: '⭐', label: 'Stars',  value: r.stargazers_count },
            { icon: '🍴', label: 'Forks',  value: r.forks_count      },
            { icon: '👁',  label: 'Watch',  value: r.watchers_count   },
            { icon: '🔴', label: 'Issues', value: r.open_issues_count },
          ].map(({ icon, label, value }) => (
            <div key={label} className="glass-light rounded-lg p-1.5 text-center">
              <p className="text-xs">{icon}</p>
              <p className="text-white font-bold text-xs">{value.toLocaleString()}</p>
              <p className="text-city-muted text-[9px]">{label}</p>
            </div>
          ))}
        </div>

        {/* Meta row */}
        <div className="flex items-center justify-between text-[10px] text-city-muted font-mono">
          <span>Updated {ageStr}</span>
          {r.language && <span style={{ color: langColor }}>{r.language}</span>}
          <span>{(r.size / 1024).toFixed(1)} MB</span>
        </div>

        {/* Architecture */}
        <div className="p-2.5 bg-white/[0.03] rounded-lg">
          <p className="text-[9px] text-city-muted uppercase tracking-wider mb-1.5">Architecture</p>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-city-text">
            <span>🏛 {archetypeLabel(r.commitCount ?? 0, selectedBuilding.isLandmark)}</span>
            <span>🏠 {selectedBuilding.roofType}</span>
            <span>📐 {selectedBuilding.height.toFixed(1)}m</span>
            {r.commitCount !== undefined && r.commitCount > 0 && (
              <span>💾 {r.commitCount.toLocaleString()}</span>
            )}
            {r.branchCount !== undefined && <span>🌿 {r.branchCount}</span>}
            <span>📅 {new Date(r.created_at).getFullYear()}</span>
          </div>
        </div>

        {/* Topics */}
        {r.topics.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {r.topics.slice(0, 6).map(t => (
              <span key={t}
                className="text-[9px] px-2 py-0.5 rounded-full border border-white/10 text-city-muted">
                {t}
              </span>
            ))}
          </div>
        )}

      </div>{/* end scrollable body */}

      {/* ── Sticky footer ─────────────────────────────────────────────────── */}
      <div className="flex gap-1.5 p-3 flex-shrink-0 border-t border-white/[0.06]">
        <button onClick={() => goTo(prevB)} disabled={!prevB} title="Previous"
          className="px-3 py-2 rounded-lg text-sm text-city-muted border border-white/10
                     hover:text-white disabled:opacity-30 transition-colors">←</button>
        <a href={r.html_url} target="_blank" rel="noopener noreferrer"
          className="flex-1 flex items-center justify-center gap-1 py-2 rounded-lg
                     text-xs font-medium text-white transition-colors"
          style={{ background: theme.uiAccent }}>
          GitHub ↗
        </a>
        <button onClick={() => goTo(nextB)} disabled={!nextB} title="Next"
          className="px-3 py-2 rounded-lg text-sm text-city-muted border border-white/10
                     hover:text-white disabled:opacity-30 transition-colors">→</button>
      </div>

    </div>
  );
}
