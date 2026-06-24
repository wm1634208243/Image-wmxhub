"use client";

import type { StoredAuthSession } from "@/store/auth";

const SESSION_CACHE_TTL_MS = 30_000;

let cachedSession: StoredAuthSession | null = null;
let cachedSessionKey = "";
let cachedSessionExpiresAt = 0;
let cacheVersion = 0;

export function getCachedAuthSession(key: string) {
  if (cachedSession && cachedSessionKey === key && Date.now() < cachedSessionExpiresAt) {
    return cachedSession;
  }
  return null;
}

export function rememberValidatedAuthSession(session: StoredAuthSession) {
  cacheVersion += 1;
  cachedSession = session;
  cachedSessionKey = session.key;
  cachedSessionExpiresAt = Date.now() + SESSION_CACHE_TTL_MS;
}

export function invalidateAuthSessionCache() {
  cacheVersion += 1;
  cachedSession = null;
  cachedSessionKey = "";
  cachedSessionExpiresAt = 0;
}

export function getAuthSessionCacheVersion() {
  return cacheVersion;
}
