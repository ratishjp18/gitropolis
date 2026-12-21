import { useCityStore } from '../../store/store';

export function StatsPanel() {
  const { profile, cityLayout, showStats, theme } = useCityStore();
  if (!profile || !cityLayout || !showStats) return null;

  const { user } = profile;
  const { stats } = cityLayout;

  return (
    <div className="absolute top-4 left-4 w-64 glass rounded-xl p-4 animate-slide-up no-select">
      {/* Avatar + username */}
      <div className="flex items-center gap-3 mb-4">
        <img
          src={user.avatar_url}
          alt={user.login}
          className="w-10 h-10 rounded-full border border-white/10"
        />
        <div className="overflow-hidden">
          <p className="text-white font-semibold text-sm truncate">{user.name ?? user.login}</p>
          <p className="text-city-muted text-xs font-mono">@{user.login}</p>
        </div>
      </div>

      {/* Bio */}
      {user.bio && (
        <p className="text-city-muted text-xs mb-4 leading-relaxed line-clamp-2">{user.bio}</p>
      )}

      {/* Key stats */}
      <div className="grid grid-cols-3 gap-2 mb-4">
        {[
          { label: 'Repos',     value: user.public_repos },
          { label: 'Stars',     value: stats.totalStars   },
          { label: 'Followers', value: user.followers     },
        ].map(({ label, value }) => (
          <div key={label} className="glass-light rounded-lg p-2 text-center">
            <p className="text-white font-bold text-sm">{fmtNum(value)}</p>
            <p className="text-city-muted text-[10px] mt-0.5">{label}</p>
          </div>
        ))}
      </div>

      {/* Language breakdown */}
      {stats.languageBreakdown.length > 0 && (
        <div>
          <p className="text-city-muted text-[10px] uppercase tracking-wider mb-2">Languages</p>
          <div className="space-y-1.5">
            {stats.languageBreakdown.slice(0, 6).map(({ language, count, color }) => {
              const pct = Math.round((count / stats.totalBuildings) * 100);
              return (
                <div key={language} className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: color }} />
                  <span className="text-white text-xs flex-1 truncate">{language}</span>
                  <span className="text-city-muted text-[10px] font-mono">{pct}%</span>
                  <div className="w-12 h-1 bg-city-border rounded-full overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* City link */}
      <a
        href={user.html_url}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 flex items-center justify-center gap-1.5 text-xs py-2 rounded-lg border border-white/10 text-city-muted hover:text-white hover:border-white/20 transition-colors"
      >
        <span>View on GitHub</span>
        <span className="text-[10px]">↗</span>
      </a>
    </div>
  );
}

function fmtNum(n: number): string {
  if (n >= 1000) return (n / 1000).toFixed(1) + 'k';
  return String(n);
}
