import { useCityStore } from '../../store/store';
import { LANGUAGE_COLORS } from '../../lib/cityGenerator';

export function TownHallModal() {
  const { showTownHall, setShowTownHall, profile, cityLayout, theme } = useCityStore();
  if (!showTownHall || !profile || !cityLayout) return null;

  const { user, repos } = profile;
  const { stats } = cityLayout;

  // ── Computed stats ────────────────────────────────────────────────────────
  const memberSince   = new Date(user.created_at);
  const accountAgeYrs = ((Date.now() - memberSince.getTime()) / (365.25 * 86_400_000)).toFixed(1);
  const originalRepos = repos.filter(r => !r.fork).length;
  const forkedRepos   = repos.filter(r => r.fork).length;
  const archivedRepos = repos.filter(r => r.archived).length;
  const activeRepos   = repos.filter(r => !r.archived).length;
  const totalSizeKB   = repos.reduce((s, r) => s + r.size, 0);
  const totalIssues   = repos.reduce((s, r) => s + r.open_issues_count, 0);

  const mostStarred   = [...repos].sort((a, b) => b.stargazers_count - a.stargazers_count)[0];
  const largest       = [...repos].sort((a, b) => b.size - a.size)[0];
  const oldest        = [...repos].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())[0];
  const mostRecent    = [...repos].sort((a, b) => new Date(b.pushed_at).getTime() - new Date(a.pushed_at).getTime())[0];
  const mostCommits   = [...cityLayout.buildings].sort((a, b) => (b.repo.commitCount ?? 0) - (a.repo.commitCount ?? 0))[0];

  const fmtSize = (kb: number) => kb >= 1_000_000 ? `${(kb/1_000_000).toFixed(1)} GB` : kb >= 1000 ? `${(kb/1000).toFixed(1)} MB` : `${kb} KB`;
  const fmtNum  = (n: number) => n >= 1_000_000 ? `${(n/1_000_000).toFixed(1)}M` : n >= 1000 ? `${(n/1000).toFixed(1)}k` : String(n);
  const timeAgo = (date: string) => {
    const d = (Date.now() - new Date(date).getTime()) / 86_400_000;
    return d < 1 ? 'today' : d < 7 ? `${Math.floor(d)}d ago` : d < 30 ? `${Math.floor(d/7)}w ago` : d < 365 ? `${Math.floor(d/30)}mo ago` : `${Math.floor(d/365)}y ago`;
  };

  return (
    <div className="absolute inset-y-0 right-0 w-96 glass flex flex-col animate-slide-up no-select z-20 overflow-hidden"
      style={{ borderLeft: `1px solid rgba(255,255,255,0.08)` }}>

      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.07] flex-shrink-0">
        <div className="flex items-center gap-3">
          <span className="text-xl">🏙</span>
          <div>
            <p className="text-white font-bold text-sm leading-none">Gitropolis City Hall</p>
            <p className="text-city-muted text-[10px] mt-0.5">Developer Profile</p>
          </div>
        </div>
        <button onClick={() => setShowTownHall(false)}
          className="text-city-muted hover:text-white text-xl leading-none w-7 h-7 flex items-center justify-center rounded-lg hover:bg-white/8 transition-colors">×</button>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">

        {/* ── Profile ── */}
        <div className="flex items-start gap-3">
          <img src={user.avatar_url} alt={user.login}
            className="w-14 h-14 rounded-xl border-2 flex-shrink-0"
            style={{ borderColor: theme.accentColor }} />
          <div className="overflow-hidden flex-1">
            <p className="text-white font-bold text-sm">{user.name ?? user.login}</p>
            <p className="text-city-muted text-xs font-mono">@{user.login}</p>
            {user.bio && <p className="text-city-muted text-xs mt-1 leading-relaxed line-clamp-2">{user.bio}</p>}
            <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1.5">
              {user.location && <span className="text-[10px] text-city-muted">📍 {user.location}</span>}
              {user.company  && <span className="text-[10px] text-city-muted">🏢 {user.company}</span>}
              {user.blog     && <a href={user.blog.startsWith('http') ? user.blog : `https://${user.blog}`} target="_blank" rel="noreferrer" className="text-[10px] text-city-muted hover:text-white">🔗 website</a>}
            </div>
            <p className="text-[10px] text-city-muted mt-1">
              Member since {memberSince.toLocaleDateString('en', { month: 'short', year: 'numeric' })} · {accountAgeYrs} yrs
            </p>
          </div>
        </div>

        {/* ── Community stats ── */}
        <div>
          <SectionTitle>Community</SectionTitle>
          <div className="grid grid-cols-3 gap-2">
            {[
              { icon: '👥', label: 'Followers', value: fmtNum(user.followers) },
              { icon: '➡️', label: 'Following', value: fmtNum(user.following) },
              { icon: '📦', label: 'Repos',     value: fmtNum(user.public_repos) },
            ].map(({ icon, label, value }) => (
              <StatCard key={label} icon={icon} label={label} value={value} />
            ))}
          </div>
        </div>

        {/* ── Repository stats ── */}
        <div>
          <SectionTitle>Repositories</SectionTitle>
          <div className="grid grid-cols-2 gap-2 mb-2">
            {[
              { icon: '✨', label: 'Original',  value: fmtNum(originalRepos) },
              { icon: '🍴', label: 'Forked',    value: fmtNum(forkedRepos) },
              { icon: '⭐', label: 'Stars',     value: fmtNum(stats.totalStars) },
              { icon: '🍴', label: 'Forks',     value: fmtNum(stats.totalForks) },
              { icon: '🔴', label: 'Issues',    value: fmtNum(totalIssues) },
              { icon: '📦', label: 'Archived',  value: fmtNum(archivedRepos) },
              { icon: '✅', label: 'Active',    value: fmtNum(activeRepos) },
              { icon: '💾', label: 'Total Size', value: fmtSize(totalSizeKB) },
            ].map(({ icon, label, value }) => (
              <StatCard key={label} icon={icon} label={label} value={value} small />
            ))}
          </div>
          {/* Notable repos */}
          <div className="space-y-1.5">
            {[
              { label: '⭐ Most starred', repo: mostStarred, detail: `${mostStarred?.stargazers_count ?? 0} stars` },
              { label: '📐 Largest codebase', repo: largest, detail: fmtSize(largest?.size ?? 0) },
              { label: '💾 Most commits', repo: mostCommits?.repo, detail: `${mostCommits?.repo.commitCount ?? 0} commits` },
              { label: '🕰 Oldest', repo: oldest, detail: timeAgo(oldest?.created_at ?? '') },
              { label: '🔄 Most recent', repo: mostRecent, detail: timeAgo(mostRecent?.pushed_at ?? '') },
            ].map(({ label, repo, detail }) => repo && (
              <div key={label} className="flex items-center justify-between text-xs">
                <span className="text-city-muted truncate flex-1">{label}</span>
                <span className="text-white font-mono truncate max-w-[120px] text-right ml-2">{repo.name}</span>
                <span className="text-city-muted ml-2 flex-shrink-0 text-[10px]">{detail}</span>
              </div>
            ))}
          </div>
        </div>

        {/* ── Contribution stats ── */}
        <div>
          <SectionTitle>Contributions</SectionTitle>
          <div className="grid grid-cols-2 gap-2">
            {[
              { icon: '💾', label: 'Total Commits', value: fmtNum(stats.totalCommits) },
              { icon: '📊', label: 'Repos in City', value: String(stats.totalBuildings) },
            ].map(({ icon, label, value }) => (
              <StatCard key={label} icon={icon} label={label} value={value} />
            ))}
          </div>
          {/* Per-repo commit bar */}
          <div className="mt-2 space-y-1">
            {cityLayout.buildings
              .filter(b => !b.isLandmark && (b.repo.commitCount ?? 0) > 0)
              .sort((a, b) => (b.repo.commitCount ?? 0) - (a.repo.commitCount ?? 0))
              .slice(0, 6)
              .map(b => {
                const pct = Math.round(((b.repo.commitCount ?? 0) / Math.max(stats.totalCommits, 1)) * 100);
                const col = LANGUAGE_COLORS[b.repo.language ?? ''] ?? '#607080';
                return (
                  <div key={b.id} className="flex items-center gap-2">
                    <span className="text-[9px] text-white/70 truncate w-28 flex-shrink-0">{b.repo.name}</span>
                    <div className="flex-1 h-1.5 bg-city-border rounded-full overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${Math.max(pct, 2)}%`, background: col }} />
                    </div>
                    <span className="text-[9px] text-city-muted w-10 text-right flex-shrink-0">{b.repo.commitCount}</span>
                  </div>
                );
              })}
          </div>
        </div>

        {/* ── Languages ── */}
        <div>
          <SectionTitle>Languages</SectionTitle>
          <div className="space-y-2">
            {stats.languageBreakdown.map(({ language, count, color }) => {
              const pct = Math.round((count / stats.totalBuildings) * 100);
              const totalKB = repos.filter(r => r.language === language).reduce((s, r) => s + r.size, 0);
              return (
                <div key={language} className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: color }} />
                  <span className="text-white text-xs flex-1 truncate">{language}</span>
                  <span className="text-city-muted text-[10px] font-mono">{count} repos</span>
                  <span className="text-city-muted text-[10px] font-mono">{fmtSize(totalKB)}</span>
                  <div className="w-14 h-1 bg-city-border rounded-full overflow-hidden flex-shrink-0">
                    <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {stats.hiddenRepos > 0 && (
          <p className="text-[10px] text-city-muted text-center opacity-60">
            +{stats.hiddenRepos} repositories not shown as buildings
          </p>
        )}
      </div>

      {/* Footer */}
      <div className="px-5 py-3 border-t border-white/[0.07] flex-shrink-0">
        <a href={user.html_url} target="_blank" rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl text-sm font-medium transition-all hover:opacity-90"
          style={{ background: theme.uiAccent, color: '#fff' }}>
          View GitHub Profile ↗
        </a>
      </div>
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <p className="text-[9px] uppercase tracking-widest text-city-muted font-medium mb-2">{children}</p>;
}

function StatCard({ icon, label, value, small }: { icon: string; label: string; value: string; small?: boolean }) {
  return (
    <div className="glass-light rounded-xl p-2 text-center">
      <p className={small ? 'text-xs' : 'text-sm'}>{icon}</p>
      <p className="text-white font-bold text-xs">{value}</p>
      <p className="text-city-muted text-[9px]">{label}</p>
    </div>
  );
}
