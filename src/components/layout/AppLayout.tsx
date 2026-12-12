import React, { ReactNode, useEffect, memo, useState, Suspense } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import { TopNav } from "./TopNav";
import { MobileBottomNav } from "./MobileBottomNav";
import { MobileHeader } from "./MobileHeader";
import { Button } from "@/components/ui/button";
import { LogIn } from "lucide-react";
import { lazyWithRetry } from "@/utils/lazyWithRetry";
import { cn } from "@/lib/utils";
// The entire admin desktop layout (SidebarProvider, AppSidebar, ResizeHandle,
// shadcn sidebar primitives) is code-split into its own chunk — learners never
// download any of it. lazyWithRetry recovers from stale chunk errors after a
// new deploy by triggering a one-shot cache-busting reload.
const AdminDesktopLayout = lazyWithRetry(() => import("./AdminDesktopLayout"));
const AssistantDock = lazyWithRetry(() => import("@/components/assistant/AssistantDock").then(m => ({ default: m.AssistantDock })));
// ProfileSheet is only shown when the user opens the avatar menu; lazy-load so
// its learning-track queries and sub-forms don't bloat the initial bundle.
const ProfileSheet = lazyWithRetry(() => import("@/components/profile/ProfileSheet").then(m => ({ default: m.ProfileSheet })));
import { GlobalSearchHost } from "@/components/GlobalSearch";
import { useAdmin } from "@/hooks/useAdmin";
import { useSimplifiedAuth } from "@/hooks/useSimplifiedAuth";
import { useMyName } from "@/hooks/useMyName";
import { useVersionCheck } from "@/hooks/useVersionCheck";
import { useNavigate, useLocation } from "react-router-dom";
import { useHeldLoading } from "@/hooks/useHeldLoading";

// Safe fallback to avoid crash if AdminProvider isn't mounted (e.g., during boot/HMR)
const useAdminSafe = () => {
  try {
    return useAdmin();
  } catch {
    return { isAdmin: false };
  }
};

// Safe fallback to avoid crash if SimplifiedAuthProvider isn't mounted
const useSimplifiedAuthSafe = () => {
  try {
    return useSimplifiedAuth();
  } catch {
    return { user: null, loading: true, signOut: () => Promise.resolve() };
  }
};

interface AppLayoutProps {
  children: ReactNode;
}

const AppLayout = memo(function AppLayout({ children }: AppLayoutProps) {
  const { isAdmin } = useAdminSafe();
  const { user, loading, signOut } = useSimplifiedAuthSafe();
  const { initial } = useMyName();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const [profileOpen, setProfileOpen] = useState(false);
  const location = useLocation();

  // Prompt user to refresh when a new build is deployed.
  useVersionCheck();

  // Hide generic mobile top bar on script hub routes (each page uses BrandedPageHeader + hub tabs)
  const scriptsRoutes = ['/scripts', '/servicing', '/objections', '/playbooks', '/flows', '/concept-cards', '/case-vault', '/drawings-playbook'];
  const hideMobileHeader = isMobile && scriptsRoutes.some(r => location.pathname.startsWith(r));

  // Read sidebar state from cookie for persistence
  const sidebarDefaultOpen = React.useMemo(() => {
    try {
      const match = document.cookie.match(/(?:^|;\s*)sidebar:state=([^;]*)/);
      if (match) return match[1] === 'true';
    } catch {}
    return true;
  }, []);

  // Restore saved sidebar width
  useEffect(() => {
    try {
      const saved = localStorage.getItem("sidebar-width");
      if (saved) document.documentElement.style.setProperty("--sidebar-width", saved);
    } catch {}
  }, []);

  // Auto-sync disabled to improve performance

  const showLoader = useHeldLoading(loading);
  // Show loading state while auth initializes
  if (showLoader) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center animate-in fade-in fill-mode-both [animation-delay:250ms]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading authentication...</p>
        </div>
      </div>
    );
  }
  
  // For unauthenticated users, show simple layout without sidebar
  if (!user) {
    const isAuthPage = location.pathname === '/auth' || location.pathname.startsWith('/auth');

    // On the auth page itself, strip all chrome — no nav, no header
    if (isAuthPage) {
      return <main className="min-h-screen">{children}</main>;
    }

    if (isMobile) {
      return (
        <div className="min-h-screen w-full">
          {!hideMobileHeader && (
            <MobileHeader 
              title="FINternship Learning Platform"
              rightAction={
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => navigate('/auth')}
                  className="flex items-center gap-2"
                >
                  <LogIn className="h-4 w-4" />
                  Sign In
                </Button>
              }
            />
          )}
          <main className="flex-1 pb-32">
            {children}
          </main>
          <MobileBottomNav />
        </div>
      );
    }

    return (
      <div className="min-h-screen w-full">
        {/* Top Bar for unauthenticated users on non-auth pages */}
        <header className="flex h-12 items-center justify-between gap-2 border-b bg-card px-4 sticky top-0 z-10">
          <h1 className="text-lg font-semibold">FINternship Learning Platform</h1>
          <Button
            variant="default"
            size="sm"
            onClick={() => navigate('/auth')}
            className="flex items-center gap-2"
          >
            <LogIn className="h-4 w-4" />
            Sign In
          </Button>
        </header>
        <main className="flex-1">
          {children}
        </main>
      </div>
    );
  }
  
  // Admins / master admins get one tree at both widths (sidebar on desktop, mobile header and bottom nav on
  // phones), so crossing 768px does not remount the page and lose what they typed.
  if (isAdmin) {
    return (
      <>
        <Suspense fallback={<div className="min-h-screen" aria-hidden />}>
          <AdminDesktopLayout
            sidebarDefaultOpen={sidebarDefaultOpen}
            userInitials={initial}
            onProfileClick={() => setProfileOpen(true)}
            isMobile={isMobile}
            mainClassName={isMobile ? cn("flex-1 page-transition", /^\/(cmfas\/chat|product\/[^/]+\/ai-assistant)/.test(location.pathname) ? "" : "pb-40") : undefined}
          >
            {children}
          </AdminDesktopLayout>
        </Suspense>
        {isMobile && <MobileBottomNav />}

        <GlobalSearchHost />
        <Suspense fallback={null}>
          <AssistantDock />
        </Suspense>
        {profileOpen && (
          <Suspense fallback={null}>
            <ProfileSheet open={profileOpen} onOpenChange={setProfileOpen} />
          </Suspense>
        )}
      </>
    );
  }

  // Mobile Layout for authenticated learners
  if (isMobile) {
    return (
      <div className="min-h-screen w-full overflow-x-clip">
        <MobileHeader onAvatarClick={() => setProfileOpen(true)} />

        {/* pb-40 clears the bottom nav plus the floating AI launcher above it, so the last row of every page can scroll out from under both.
            The CMFAS tutor and product AI chats size themselves to the screen and hide the launcher, so the room would only be a blank band. */}
        <main className={cn("flex-1 page-transition", /^\/(cmfas\/chat|product\/[^/]+\/ai-assistant)/.test(location.pathname) ? "" : "pb-40")}>
          {children}
        </main>
        
        <MobileBottomNav />

        <GlobalSearchHost />
        <Suspense fallback={null}>
          <AssistantDock />
        </Suspense>
        {profileOpen && (
          <Suspense fallback={null}>
            <ProfileSheet open={profileOpen} onOpenChange={setProfileOpen} />
          </Suspense>
        )}
      </div>
    );
  }

  // Desktop learner routes: top nav, full-width content, no sidebar
  return (
    <div className="min-h-screen flex flex-col">
      <TopNav onProfileClick={() => setProfileOpen(true)} />

      {/* pb-24 clears the AI launcher (bottom-6 + 56px) so the last row scrolls out from under it. The two AI chats
          and /cmfas at lg fill the viewport and scroll inside their own panels, so the room would only be a blank band. */}
      <main
        className={cn(
          "min-h-0 flex-1 page-transition",
          /^\/(cmfas\/chat|product\/[^/]+\/ai-assistant)/.test(location.pathname) ? "" : location.pathname.startsWith("/cmfas") ? "pb-24 lg:pb-0" : "pb-24",
        )}
      >
        {children}
      </main>

      <GlobalSearchHost />
      <Suspense fallback={null}>
        <AssistantDock />
      </Suspense>
      {profileOpen && (
        <Suspense fallback={null}>
          <ProfileSheet open={profileOpen} onOpenChange={setProfileOpen} />
        </Suspense>
      )}
    </div>
  );
});

export { AppLayout };