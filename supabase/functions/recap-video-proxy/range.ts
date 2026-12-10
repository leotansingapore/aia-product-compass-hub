// An open `Range: bytes=0-` made the proxy stream the whole 128 MB file on every
// page view, even with preload="metadata" (95 GB of egress Nov 6 - Dec 5, mostly
// headless page sweeps). Players ask for the next range as they need it, so
// capping each response loses nothing for a viewer.
export const CHUNK_BYTES = 4 * 1024 * 1024;

// Returns the Range header to send upstream. Anything that is not a single
// `bytes=start-[end]` range (no header, suffix or multi-range) passes through.
export function capRange(range: string | null): string | null {
  const m = range?.match(/^bytes=(\d+)-(\d*)$/);
  if (!m) return range;
  const start = Number(m[1]);
  const maxEnd = start + CHUNK_BYTES - 1;
  const end = m[2] === "" ? maxEnd : Math.min(Number(m[2]), maxEnd);
  return `bytes=${start}-${end}`;
}
