import type { GitHubUser, GitHubRepo, GitHubProfile, AppError } from '../types';

const BASE = 'https://api.github.com';
const CACHE_TTL      = 5  * 60 * 1000; // 5 min  — repo list
const COMMIT_CACHE_TTL = 60 * 60 * 1000; // 60 min — commit counts change slowly

interface CacheEntry<T> { data: T; ts: number; ttl: number }

function cacheGet<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(`gitropolis:${key}`);
    if (!raw) return null;
    const entry: CacheEntry<T> = JSON.parse(raw);
    if (Date.now() - entry.ts > entry.ttl) { localStorage.removeItem(`gitropolis:${key}`); return null; }
    return entry.data;
  } catch { return null; }
}

function cacheSet<T>(key: string, data: T, ttl = CACHE_TTL) {
  try {
    localStorage.setItem(`gitropolis:${key}`, JSON.stringify({ data, ts: Date.now(), ttl }));
  } catch { /* storage full */ }
}

async function ghFetch<T>(path: string, token?: string): Promise<T> {
  const cached = cacheGet<T>(path);
  if (cached) return cached;

  const headers: Record<string, string> = { Accept: 'application/vnd.github.v3+json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${BASE}${path}`, { headers });

  if (res.status === 404) throw { code: 'NOT_FOUND', message: 'GitHub user not found.' } as AppError;
  if (res.status === 403 || res.status === 429) {
    const reset = res.headers.get('X-RateLimit-Reset');
    const time = reset ? new Date(parseInt(reset) * 1000).toLocaleTimeString() : 'soon';
    throw { code: 'RATE_LIMIT', message: `API rate limit reached. Resets at ${time}.` } as AppError;
  }
  if (!res.ok) throw { code: 'UNKNOWN', message: `GitHub API error: ${res.status}` } as AppError;

  const data = await res.json() as T;
  cacheSet(path, data);
  return data;
}

/**
 * Fetch the total commit count for one repo.
 * Uses the trick: GET /commits?per_page=1 → parse "last" page from Link header.
 * Cached for 1 hour since commit counts change slowly.
 */
async function fetchCommitCount(owner: string, repo: string, token?: string): Promise<number> {
  const key = `cc/${owner}/${repo}`;
  const cached = cacheGet<number>(key);
  if (cached !== null) return cached;

  const headers: Record<string, string> = { Accept: 'application/vnd.github.v3+json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  try {
    const res = await fetch(`${BASE}/repos/${owner}/${repo}/commits?per_page=1`, { headers });
    if (!res.ok) return 0;
    const link = res.headers.get('Link') ?? '';
    const match = link.match(/[?&]page=(\d+)>;\s*rel="last"/);
    const count = match ? parseInt(match[1]) : 1;
    cacheSet(key, count, COMMIT_CACHE_TTL);
    return count;
  } catch { return 0; }
}

/**
 * Fetch commit counts for a list of repos in parallel (all at once).
 * Returns a map of repo.id → commit count.
 * Silently ignores failures — builds fall back to 0.
 */
export async function fetchCommitCounts(
  owner: string,
  repos: GitHubRepo[],
  token?: string,
): Promise<Map<number, number>> {
  const results = await Promise.allSettled(
    repos.map(r =>
      fetchCommitCount(owner, r.name, token).then(n => [r.id, n] as [number, number])
    )
  );
  const map = new Map<number, number>();
  results.forEach(r => { if (r.status === 'fulfilled') map.set(r.value[0], r.value[1]); });
  return map;
}

/** Fetch branch count for one repo. */
async function fetchBranchCount(owner: string, repo: string, token: string): Promise<number> {
  const key = `bc/${owner}/${repo}`;
  const cached = cacheGet<number>(key);
  if (cached !== null) return cached;
  const headers: Record<string, string> = { Accept: 'application/vnd.github.v3+json', Authorization: `Bearer ${token}` };
  try {
    const res = await fetch(`${BASE}/repos/${owner}/${repo}/branches?per_page=1`, { headers });
    if (!res.ok) return 1;
    const link = res.headers.get('Link') ?? '';
    const match = link.match(/[?&]page=(\d+)>;\s*rel="last"/);
    const count = match ? parseInt(match[1]) : 1;
    cacheSet(key, count, COMMIT_CACHE_TTL);
    return count;
  } catch { return 1; }
}

/** Fetch branch counts in parallel. Only runs when a token is present (preserves unauthenticated quota). */
export async function fetchBranchCounts(
  owner: string,
  repos: GitHubRepo[],
  token?: string,
): Promise<Map<number, number>> {
  if (!token) return new Map();
  const results = await Promise.allSettled(
    repos.map(r => fetchBranchCount(owner, r.name, token).then(n => [r.id, n] as [number, number]))
  );
  const map = new Map<number, number>();
  results.forEach(r => { if (r.status === 'fulfilled') map.set(r.value[0], r.value[1]); });
  return map;
}

export async function fetchProfile(username: string, token?: string): Promise<GitHubProfile> {
  const trimmed = username.trim().toLowerCase();
  if (!trimmed) throw { code: 'UNKNOWN', message: 'Please enter a GitHub username.' } as AppError;

  const user = await ghFetch<GitHubUser>(`/users/${trimmed}`, token);

  const repos: GitHubRepo[] = [];
  for (let page = 1; page <= 4; page++) {
    const chunk = await ghFetch<GitHubRepo[]>(
      `/users/${trimmed}/repos?per_page=100&page=${page}&sort=updated`,
      token,
    );
    repos.push(...chunk);
    if (chunk.length < 100) break;
  }

  return { user, repos };
}
