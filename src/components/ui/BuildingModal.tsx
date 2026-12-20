import { useCityStore } from '../../store/store';
import { LANGUAGE_COLORS } from '../../lib/cityGenerator';

export function BuildingModal() {
  const { selectedBuilding, selectBuilding, theme } = useCityStore();
  if (!selectedBuilding) return null;

  const r = selectedBuilding.repo;
  const langColor = LANGUAGE_COLORS[r.language ?? ''] ?? '#607080';
  const daysAgo = Math.floor((Date.now() - new Date(r.pushed_at).getTime()) / 86_400_000);
  const ageStr = daysAgo < 1 ? 'today' : daysAgo < 7 ? `${daysAgo}d ago` : daysAgo < 30 ? `${Math.round(daysAgo / 7)}w ago` : daysAgo < 365 ? `${Math.round(daysAgo / 30)}mo ago` : `${Math.round(daysAgo / 365)}y ago`;

  return (
    <div className="absolute bottom-6 left-1/2 -translate-x-1/2 w-[360px] glass rounded-2xl p-5 animate-slide-up no-select z-10">
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1 overflow-hidden pr-3">
          <div className="flex items-center gap-2 mb-0.5">
            {r.language && (
              <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: langColor }} />
            )}
            <h3 className="text-white font-semibold text-sm truncate">{r.name}</h3>
            {r.archived && (
              <span className="text-[10px] text-orange-400 border border-orange-400/30 px-1.5 py-0.5 rounded">archived</span>
            )}
            {r.fork && (
              <span className="text-[10px] text-sky-400 border border-sky-400/30 px-1.5 py-0.5 rounded">fork</span>
            )}
          </div>
          <p className="text-city-muted text-xs font-mono">{r.full_name}</p>
        </div>
        <button
          onClick={() => selectBuilding(null)}
          className="text-city-muted hover:text-white transition-colors text-lg leading-none w-6 h-6 flex items-center justify-center rounded"
          aria-label="Close"
        >×</button>
      </div>

      {r.description && (
        <p className="text-city-text text-xs leading-relaxed mb-3 line-clamp-2">{r.description}</p>
      )}

      {/* Metrics */}
      <div className="grid grid-cols-4 gap-2 mb-3">
        {[
          { icon: '⭐', label: 'Stars',  value: r.stargazers_count },
          { icon: '🍴', label: 'Forks',  value: r.forks_count      },
          { icon: '👁',  label: 'Watch',  value: r.watchers_count   },
          { icon: '🔴', label: 'Issues', value: r.open_issues_count },
        ].map(({ icon, label, value }) => (
          <div key={label} className="glass-light rounded-lg p-2 text-center">
            <p className="text-xs">{icon}</p>
            <p className="text-white font-bold text-xs">{value.toLocaleString()}</p>
            <p className="text-city-muted text-[10px]">{label}</p>
          </div>
        ))}
      </div>

      {/* Footer info */}
      <div className="flex items-center justify-between mb-4 text-[10px] text-city-muted font-mono">
        <span>Updated {ageStr}</span>
        {r.language && <span style={{ color: langColor }}>{r.language}</span>}
        <span>{(r.size / 1024).toFixed(1)} MB</span>
      </div>

      {/* Building metadata */}
      <div className="mb-4 p-2.5 bg-white/[0.03] rounded-lg">
        <p className="text-[10px] text-city-muted uppercase tracking-wider mb-1.5">City Architecture</p>
        <div className="flex items-center gap-4 text-xs text-city-text">
          <span>🏛 {selectedBuilding.style.label}</span>
          <span>🏠 {selectedBuilding.roofType}</span>
          <span>📐 {selectedBuilding.height.toFixed(1)}m tall</span>
        </div>
      </div>

      {/* Topics */}
      {r.topics.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-4">
          {r.topics.slice(0, 5).map(t => (
            <span key={t} className="text-[10px] px-2 py-0.5 rounded-full border border-white/10 text-city-muted">
              {t}
            </span>
          ))}
        </div>
      )}

      {/* CTA */}
      <a
        href={r.html_url}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center justify-center gap-2 w-full py-2.5 rounded-lg text-sm font-medium transition-colors"
        style={{ background: theme.uiAccent, color: '#fff' }}
      >
        Open on GitHub ↗
      </a>
    </div>
  );
}
