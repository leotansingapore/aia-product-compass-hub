// The staging copy (staging.finternship.com, branch `staging`) runs the same build against the live database.
// This pill tells anyone testing there which site they are on. It never blocks a click.
const STAGING_HOST = /(^staging\.|^finternship-staging\.|-git-staging-)/;

export function isStagingHost(hostname: string = typeof window === "undefined" ? "" : window.location.hostname) {
  return STAGING_HOST.test(hostname);
}

export function StagingBadge() {
  if (!isStagingHost()) return null;
  return (
    <div
      role="status"
      className="pointer-events-none fixed bottom-20 left-3 z-[100] rounded-full bg-amber-400 px-3 py-1 text-xs font-bold text-black shadow-md lg:bottom-3"
    >
      Staging copy, not the live academy
    </div>
  );
}
