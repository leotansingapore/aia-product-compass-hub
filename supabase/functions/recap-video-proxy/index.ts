// Streams the Week 1 recap video from a GitHub release with proper headers
// for inline `<video>` playback on iOS Safari and range-request support
// for scrub / 10-sec skip on every browser.
//
// GitHub's release CDN serves with `Content-Disposition: attachment` and
// `Content-Type: application/octet-stream`, which iPad treats as a download.
// We pass through the byte stream with Content-Type rewritten to `video/mp4`
// and Content-Disposition set to `inline`.

import { capRange } from "./range.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, range",
  "Access-Control-Expose-Headers":
    "content-length, content-range, accept-ranges, content-type",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
};

// Each entry has a `video` (mp4) URL and an optional `vtt` (WebVTT subtitle)
// URL. Callers request `?key=week-1` for the video and `?key=week-1.vtt` for
// the subtitle track.
type Asset = { video: string; vtt?: string };

const ASSET_MAP: Record<string, Asset> = {
  "week-1": {
    video:
      "https://github.com/leotansingapore/aia-product-compass-hub/releases/download/fastrack-training-1/fastrack-training-1-preview.mp4",
    vtt:
      "https://github.com/leotansingapore/aia-product-compass-hub/releases/download/fastrack-training-1/fastrack-training-1-preview.en.vtt",
  },
  "week-2": {
    video:
      "https://github.com/leotansingapore/aia-product-compass-hub/releases/download/fastrack-training-2/fastrack-training-2-preview.mp4",
    vtt:
      "https://github.com/leotansingapore/aia-product-compass-hub/releases/download/fastrack-training-2/fastrack-training-2-preview.en.vtt",
  },
  "week-3": {
    video:
      "https://github.com/leotansingapore/aia-product-compass-hub/releases/download/fastrack-training-3/fastrack-training-3-preview.mp4",
    vtt:
      "https://github.com/leotansingapore/aia-product-compass-hub/releases/download/fastrack-training-3/fastrack-training-3-preview.en.vtt",
  },
  "week-4": {
    video:
      "https://github.com/leotansingapore/aia-product-compass-hub/releases/download/fastrack-training-4/fastrack-training-4-preview.mp4",
    vtt:
      "https://github.com/leotansingapore/aia-product-compass-hub/releases/download/fastrack-training-4/fastrack-training-4-preview.en.vtt",
  },
  "week-5": {
    video:
      "https://github.com/leotansingapore/aia-product-compass-hub/releases/download/fastrack-training-5/fastrack-training-5-preview.mp4",
    vtt:
      "https://github.com/leotansingapore/aia-product-compass-hub/releases/download/fastrack-training-5/fastrack-training-5-preview.en.vtt",
  },
  "week-7": {
    video:
      "https://github.com/leotansingapore/aia-product-compass-hub/releases/download/fastrack-training-7/fastrack-training-7-preview.mp4",
    vtt:
      "https://github.com/leotansingapore/aia-product-compass-hub/releases/download/fastrack-training-7/fastrack-training-7-preview.en.vtt",
  },
  "week-9": {
    video:
      "https://github.com/leotansingapore/aia-product-compass-hub/releases/download/fastrack-training-9/fastrack-training-9-preview.mp4",
    vtt:
      "https://github.com/leotansingapore/aia-product-compass-hub/releases/download/fastrack-training-9/fastrack-training-9-preview.en.vtt",
  },
};

// Keys minted by an automation (weekly team trainings) are resolved by
// convention instead of being pasted into ASSET_MAP, so the function does not
// need a redeploy every week. Convention: key `team-training-2026-08-26` means
// release tag `team-training-2026-08-26` holding
// `team-training-2026-08-26-preview.mp4` and `...-preview.en.vtt`.
// First 60 recaps cut into one video per day use `recap-w1-d3` (week 1, day 3).
const RELEASE_BASE =
  "https://github.com/leotansingapore/aia-product-compass-hub/releases/download";
const CONVENTION_PREFIXES = ["team-training-", "recap-w"];

function resolveByConvention(key: string): Asset | null {
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(key)) return null;
  if (!CONVENTION_PREFIXES.some((p) => key.startsWith(p))) return null;
  const base = `${RELEASE_BASE}/${key}/${key}-preview`;
  return { video: `${base}.mp4`, vtt: `${base}.en.vtt` };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const url = new URL(req.url);
  const rawKey = url.searchParams.get("key") ?? "week-1";
  const wantVtt = rawKey.endsWith(".vtt");
  const key = wantVtt ? rawKey.slice(0, -".vtt".length) : rawKey;
  const asset = ASSET_MAP[key] ?? resolveByConvention(key);
  if (!asset) {
    return new Response(`Unknown video key: ${rawKey}`, {
      status: 404,
      headers: corsHeaders,
    });
  }
  if (wantVtt && !asset.vtt) {
    return new Response(`No subtitles available for ${key}`, {
      status: 404,
      headers: corsHeaders,
    });
  }
  const target = wantVtt ? asset.vtt! : asset.video;

  const upstreamHeaders: HeadersInit = {};
  const range = capRange(req.headers.get("range"));
  if (range && !wantVtt) upstreamHeaders["range"] = range;

  const upstream = await fetch(target, {
    method: req.method,
    headers: upstreamHeaders,
    redirect: "follow",
  });

  const headers = new Headers(corsHeaders);
  if (wantVtt) {
    headers.set("Content-Type", "text/vtt; charset=utf-8");
    headers.set("Cache-Control", "public, max-age=3600");
  } else {
    headers.set("Content-Type", "video/mp4");
    headers.set("Content-Disposition", "inline");
    headers.set("Accept-Ranges", "bytes");
    headers.set("Cache-Control", "public, max-age=3600");
  }

  const passthrough = [
    "content-length",
    "content-range",
    "etag",
    "last-modified",
  ];
  for (const h of passthrough) {
    const v = upstream.headers.get(h);
    if (v) headers.set(h, v);
  }

  return new Response(upstream.body, {
    status: upstream.status,
    headers,
  });
});
