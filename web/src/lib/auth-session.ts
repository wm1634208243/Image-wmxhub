"use client";

import { fetchMe } from "@/lib/api";
import {
  getAuthSessionCacheVersion,
  getCachedAuthSession,
  invalidateAuthSessionCache,
  rememberValidatedAuthSession,
} from "@/lib/auth-session-cache";
import { clearStoredAuthSession, getStoredAuthSession, setStoredAuthSession, type StoredAuthSession } from "@/store/auth";

let pendingSession: Promise<StoredAuthSession | null> | null = null;
let pendingSessionKey = "";

export async function getOptimisticAuthSession(): Promise<StoredAuthSession | null> {
  const storedSession = await getStoredAuthSession();
  if (!storedSession) {
    invalidateAuthSessionCache();
    return null;
  }
  return storedSession;
}

export async function getValidatedAuthSession(): Promise<StoredAuthSession | null> {
  const storedSession = await getStoredAuthSession();
  if (!storedSession) {
    invalidateAuthSessionCache();
    return null;
  }

  const cachedSession = getCachedAuthSession(storedSession.key);
  if (cachedSession) {
    return cachedSession;
  }

  if (pendingSession && pendingSessionKey === storedSession.key) {
    return pendingSession;
  }

  const startedAtVersion = getAuthSessionCacheVersion();
  const startedKey = storedSession.key;
  const nextPendingSession = (async () => {
    try {
      const data = await fetchMe();
      if (startedAtVersion !== getAuthSessionCacheVersion()) {
        return null;
      }
      const nextSession: StoredAuthSession = {
        key: startedKey,
        role: data.user.role,
        subjectId: data.user.id,
        name: data.user.username,
      };
      await setStoredAuthSession(nextSession);
      rememberValidatedAuthSession(nextSession);
      return nextSession;
    } catch {
      await clearStoredAuthSession();
      invalidateAuthSessionCache();
      return null;
    } finally {
      if (pendingSession === nextPendingSession) {
        pendingSession = null;
        pendingSessionKey = "";
      }
    }
  })();

  pendingSession = nextPendingSession;
  pendingSessionKey = startedKey;
  return pendingSession;
}

export async function refreshValidatedAuthSession(): Promise<StoredAuthSession | null> {
  invalidateAuthSessionCache();
  return getValidatedAuthSession();
}

export async function getFreshValidatedAuthSession(): Promise<StoredAuthSession | null> {
  const storedSession = await getStoredAuthSession();
  if (!storedSession) {
    invalidateAuthSessionCache();
    return null;
  }

  try {
    const data = await fetchMe();
    const nextSession: StoredAuthSession = {
      key: storedSession.key,
      role: data.user.role,
      subjectId: data.user.id,
      name: data.user.username,
    };
    await setStoredAuthSession(nextSession);
    rememberValidatedAuthSession(nextSession);
    return nextSession;
  } catch {
    await clearStoredAuthSession();
    invalidateAuthSessionCache();
    return null;
  }
}
