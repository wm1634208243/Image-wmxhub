"use client";

import localforage from "localforage";

export type AuthRole = "admin" | "user";

export type StoredAuthSession = {
  key: string;
  role: AuthRole;
  subjectId: string;
  name: string;
};

export const AUTH_KEY_STORAGE_KEY = "miaowazzImage_auth_key";
export const AUTH_SESSION_STORAGE_KEY = "miaowazzImage_auth_session";

const authStorage = localforage.createInstance({
  name: "miaowazzImage",
  storeName: "auth",
});

let cachedAuthKey: string | undefined;
let cachedAuthSession: StoredAuthSession | null | undefined;

function getLocalStorageItem(key: string) {
  if (typeof window === "undefined") {
    return "";
  }
  try {
    return window.localStorage.getItem(key) || "";
  } catch {
    return "";
  }
}

function setLocalStorageItem(key: string, value: string) {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Some privacy modes disable localStorage; localforage remains the source of truth.
  }
}

function removeLocalStorageItem(key: string) {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Some privacy modes disable localStorage; localforage remains the source of truth.
  }
}

function normalizeSession(value: unknown, fallbackKey = ""): StoredAuthSession | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const candidate = value as Partial<StoredAuthSession>;
  const key = String(candidate.key || fallbackKey || "").trim();
  const role = candidate.role === "admin" || candidate.role === "user" ? candidate.role : null;
  if (!key || !role) {
    return null;
  }

  return {
    key,
    role,
    subjectId: String(candidate.subjectId || "").trim(),
    name: String(candidate.name || "").trim(),
  };
}

function readLocalSession() {
  const storedKey = getLocalStorageItem(AUTH_KEY_STORAGE_KEY);
  const storedSession = getLocalStorageItem(AUTH_SESSION_STORAGE_KEY);
  if (!storedSession) {
    return null;
  }

  try {
    return normalizeSession(JSON.parse(storedSession), storedKey);
  } catch {
    return null;
  }
}

function writeSessionCache(session: StoredAuthSession | null) {
  cachedAuthSession = session;
  cachedAuthKey = session?.key || "";
}

function mirrorSessionToLocalStorage(session: StoredAuthSession) {
  setLocalStorageItem(AUTH_KEY_STORAGE_KEY, session.key);
  setLocalStorageItem(AUTH_SESSION_STORAGE_KEY, JSON.stringify(session));
}

export function getDefaultRouteForRole(role: AuthRole) {
  return role === "admin" ? "/accounts" : "/image";
}

export async function getStoredAuthKey() {
  if (typeof window === "undefined") {
    return "";
  }
  if (cachedAuthKey !== undefined) {
    return cachedAuthKey;
  }

  const localKey = getLocalStorageItem(AUTH_KEY_STORAGE_KEY).trim();
  if (localKey) {
    cachedAuthKey = localKey;
    return localKey;
  }

  const value = await authStorage.getItem<string>(AUTH_KEY_STORAGE_KEY);
  const nextKey = String(value || "").trim();
  cachedAuthKey = nextKey;
  if (nextKey) {
    setLocalStorageItem(AUTH_KEY_STORAGE_KEY, nextKey);
  }
  return nextKey;
}

export async function getStoredAuthSession() {
  if (typeof window === "undefined") {
    return null;
  }
  if (cachedAuthSession !== undefined) {
    return cachedAuthSession;
  }

  const localSession = readLocalSession();
  if (localSession) {
    writeSessionCache(localSession);
    return localSession;
  }

  const [storedKey, storedSession] = await Promise.all([
    authStorage.getItem<string>(AUTH_KEY_STORAGE_KEY),
    authStorage.getItem<StoredAuthSession>(AUTH_SESSION_STORAGE_KEY),
  ]);

  const normalizedSession = normalizeSession(storedSession, String(storedKey || ""));
  if (normalizedSession) {
    if (normalizedSession.key !== String(storedKey || "").trim()) {
      await authStorage.setItem(AUTH_KEY_STORAGE_KEY, normalizedSession.key);
    }
    writeSessionCache(normalizedSession);
    mirrorSessionToLocalStorage(normalizedSession);
    return normalizedSession;
  }

  if (String(storedKey || "").trim()) {
    await clearStoredAuthSession();
  }
  writeSessionCache(null);
  return null;
}

export async function setStoredAuthSession(session: StoredAuthSession) {
  const normalizedSession = normalizeSession(session);
  if (!normalizedSession) {
    await clearStoredAuthSession();
    return;
  }

  writeSessionCache(normalizedSession);
  mirrorSessionToLocalStorage(normalizedSession);
  await Promise.all([
    authStorage.setItem(AUTH_KEY_STORAGE_KEY, normalizedSession.key),
    authStorage.setItem(AUTH_SESSION_STORAGE_KEY, normalizedSession),
  ]);
}

export async function setStoredAuthKey(authKey: string) {
  const normalizedAuthKey = String(authKey || "").trim();
  if (!normalizedAuthKey) {
    await clearStoredAuthSession();
    return;
  }
  cachedAuthKey = normalizedAuthKey;
  setLocalStorageItem(AUTH_KEY_STORAGE_KEY, normalizedAuthKey);
  await authStorage.setItem(AUTH_KEY_STORAGE_KEY, normalizedAuthKey);
}

export async function clearStoredAuthSession() {
  writeSessionCache(null);
  if (typeof window === "undefined") {
    return;
  }
  removeLocalStorageItem(AUTH_KEY_STORAGE_KEY);
  removeLocalStorageItem(AUTH_SESSION_STORAGE_KEY);
  await Promise.all([
    authStorage.removeItem(AUTH_KEY_STORAGE_KEY),
    authStorage.removeItem(AUTH_SESSION_STORAGE_KEY),
  ]);
}

export async function clearStoredAuthKey() {
  await clearStoredAuthSession();
}
