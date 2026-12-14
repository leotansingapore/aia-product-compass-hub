import { lazy, Suspense, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { useSimplifiedAuth } from "@/hooks/useSimplifiedAuth";
import { useGlobalTourReset } from "@/hooks/useGlobalTourReset";
import { hasSeenAnimatedTour, isTourLandingPath } from "./tourStorage";

const AnimatedOnboardingTour = lazy(() =>
  import("./AnimatedOnboardingTour").then(m => ({
    default: m.AnimatedOnboardingTour,
  }))
);

const SKIP_PATHS = [
  "/auth",
  "/force-password",
  "/reset-password",
  "/awaiting-approval",
  "/unsubscribe",
];

// Opener bus (as openGlobalSearch): "Platform Tour" in the profile sheet opens the tour here, since the sheet unmounts on close.
let opener: (() => void) | null = null;

export function openPlatformTour(): void {
  opener?.();
}

export function AnimatedOnboardingTourController() {
  const { user, loading } = useSimplifiedAuth();
  const location = useLocation();
  const { resetAt, loaded: resetLoaded } = useGlobalTourReset();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const openTour = () => setOpen(true);
    opener = openTour;
    return () => {
      if (opener === openTour) opener = null;
    };
  }, []);

  useEffect(() => {
    if (loading || !user) return;
    if (!resetLoaded) return;
    if (SKIP_PATHS.some((p) => location.pathname.startsWith(p))) return;

    const params = new URLSearchParams(location.search);
    const forced = params.get("tour") === "1";

    if (forced) {
      setOpen(true);
      return;
    }

    // Never open itself over content the user deliberately navigated to (a
    // shared playbook link, a specific lesson). Stays pending until they next
    // land on a home surface.
    if (!isTourLandingPath(location.pathname)) return;

    if (!hasSeenAnimatedTour(user.id, resetAt)) {
      const t = window.setTimeout(() => setOpen(true), 600);
      return () => window.clearTimeout(t);
    }
  }, [user, loading, resetLoaded, resetAt, location.pathname, location.search]);

  if (!open) return null;

  return (
    <Suspense fallback={null}>
      <AnimatedOnboardingTour open={open} onClose={() => setOpen(false)} />
    </Suspense>
  );
}
