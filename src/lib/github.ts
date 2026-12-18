import type { GitHubUser, GitHubRepo, GitHubProfile, AppError } from '../types';

const BASE = 'https://api.github.com';
const CACHE_TTL = 5 * 60 * 1000; // 5 min

interface CacheEntry<T> { data: T; ts: number }

function cacheGet<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(`gitropolis:${key}`);
    if (!raw) return null;
    const entry: CacheEntry<T> = JSON.parse(raw);
    if (Date.now() - entry.ts > CACHE_TTL) { localStorage.removeItem(`gitropolis:${key}`); return null; }
    return entry.data;
  } catch { return null; }
}

function cacheSet<T>(key: string, data: T) {
  try {
    localStorage.setItem(`gitropolis:${key}`, JSON.stringify({ data, ts: Date.now() }));
  } catch { /* storage full */ }
}

async function ghFetch<T>(path: string, token?: string): Promise<T> {
  const cached = cacheGet<T>(path);
  if (cached) return cached;

  const headers: Record<string, string> = { Accept: 'application/vnd.github.v3+json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${BASE}${path}`, { headers });

  if (res.status === 404) {
    const err: AppError = { code: 'NOT_FOUND', message: 'GitHub user not found.' };
    throw err;
  }
  if (res.status === 403 || res.status === 429) {
    const reset = res.headers.get('X-RateLimit-Reset');
    const time = reset ? new Date(parseInt(reset) * 1000).toLocaleTimeString() : 'soon';
    const err: AppError = { code: 'RATE_LIMIT', message: `API rate limit reached. Resets at ${time}.` };
    throw err;
  }
  if (!res.ok) {
    const err: AppError = { code: 'UNKNOWN', message: `GitHub API error: ${res.status} ${res.statusText}` };
    throw err;
  }

  const data = await res.json() as T;
  cacheSet(path, data);
  return data;
}

export async function fetchProfile(username: string, token?: string): Promise<GitHubProfile> {
  const trimmed = username.trim().toLowerCase();
  if (!trimmed) {
    const err: AppError = { code: 'UNKNOWN', message: 'Please enter a GitHub username.' };
    throw err;
  }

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
