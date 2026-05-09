"use client";

import { useEffect, useRef } from "react";
import { useUser } from "@clerk/nextjs";

/**
 * After Clerk authentication, syncs the user into the local Postgres DB
 * by calling GET /api/user/profile once per session.
 */
export function UserSyncEffect() {
  const { user, isLoaded } = useUser();
  const syncedId = useRef<string | null>(null);

  useEffect(() => {
    if (!isLoaded || !user) return;
    if (syncedId.current === user.id) return;
    syncedId.current = user.id;

    fetch("/api/user/profile").catch((err) => {
      console.error("[UserSyncEffect] profile sync failed", err);
    });
  }, [isLoaded, user]);

  return null;
}
