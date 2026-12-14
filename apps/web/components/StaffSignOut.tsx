"use client";

import { useAuth } from "@clerk/nextjs";
import { useEffect } from "react";
import { turnOffNotifications } from "../lib/notifications";

/** Once the team member signs out, wherever they do it, this browser stops getting their messages. */
export function StaffSignOut() {
  const { isLoaded, isSignedIn } = useAuth();
  useEffect(() => {
    if (isLoaded && !isSignedIn) void turnOffNotifications("staff");
  }, [isLoaded, isSignedIn]);
  return null;
}
