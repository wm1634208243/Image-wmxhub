"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { getOptimisticAuthSession, getValidatedAuthSession } from "@/lib/auth-session";
import {
  getDefaultRouteForRole,
  type AuthRole,
  type StoredAuthSession,
} from "@/store/auth";

type UseAuthGuardResult = {
  isCheckingAuth: boolean;
  session: StoredAuthSession | null;
};

function isAllowed(session: StoredAuthSession, roleList: AuthRole[]) {
  return roleList.length === 0 || roleList.includes(session.role);
}

export function useAuthGuard(allowedRoles?: AuthRole[]): UseAuthGuardResult {
  const router = useRouter();
  const [session, setSession] = useState<StoredAuthSession | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const allowedRolesKey = (allowedRoles || []).join(",");

  useEffect(() => {
    let active = true;

    const load = async () => {
      const roleList = allowedRolesKey ? (allowedRolesKey.split(",") as AuthRole[]) : [];
      const localSession = await getOptimisticAuthSession();
      if (!active) {
        return;
      }

      if (!localSession) {
        setSession(null);
        setIsCheckingAuth(false);
        router.replace("/login");
        return;
      }

      if (!isAllowed(localSession, roleList)) {
        setSession(localSession);
        setIsCheckingAuth(false);
        router.replace(getDefaultRouteForRole(localSession.role));
        return;
      }

      setSession(localSession);
      setIsCheckingAuth(false);

      const validatedSession = await getValidatedAuthSession();
      if (!active) {
        return;
      }
      if (!validatedSession) {
        setSession(null);
        router.replace("/login");
        return;
      }
      if (!isAllowed(validatedSession, roleList)) {
        setSession(validatedSession);
        router.replace(getDefaultRouteForRole(validatedSession.role));
        return;
      }
      setSession(validatedSession);
    };

    void load();
    return () => {
      active = false;
    };
  }, [allowedRolesKey, router]);

  return { isCheckingAuth, session };
}

export function useRedirectIfAuthenticated() {
  const router = useRouter();
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  useEffect(() => {
    let active = true;

    const load = async () => {
      const localSession = await getOptimisticAuthSession();
      if (!active) {
        return;
      }

      if (localSession) {
        router.replace(getDefaultRouteForRole(localSession.role));
        return;
      }

      const storedSession = await getValidatedAuthSession();
      if (!active) {
        return;
      }
      if (storedSession) {
        router.replace(getDefaultRouteForRole(storedSession.role));
        return;
      }
      setIsCheckingAuth(false);
    };

    void load();
    return () => {
      active = false;
    };
  }, [router]);

  return { isCheckingAuth };
}
