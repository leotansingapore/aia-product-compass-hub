// The staging copy (academy.finternship.com/staging, branch `staging`) runs the same build against the live database.
// This pill tells anyone testing there which site they are on. It never blocks a click.
const STAGING_HOST = /(^staging\.|^finternship-staging\.|^academy-staging\.|-git-staging-)/;

export function isStagingHost(
  hostname: string = typeof window === "undefined" ? "" : window.location.hostname,
  base: string = import.meta.env.BASE_URL ?? "/",
) {
  return STAGING_HOST.test(hostname) || /^\/staging(\/|$)/.test(base);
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
