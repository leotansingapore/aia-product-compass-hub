import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { capRange, CHUNK_BYTES } from "./range.ts";

const last = CHUNK_BYTES - 1;

Deno.test("open range from 0 is capped to one chunk", () => {
  assertEquals(capRange("bytes=0-"), `bytes=0-${last}`);
});

Deno.test("open range mid-file is capped from its start", () => {
  assertEquals(capRange("bytes=1000-"), `bytes=1000-${1000 + last}`);
});

Deno.test("a closed range larger than a chunk is capped", () => {
  assertEquals(capRange("bytes=0-128014169"), `bytes=0-${last}`);
});

Deno.test("a small closed range is unchanged", () => {
  assertEquals(capRange("bytes=0-1"), "bytes=0-1");
});

Deno.test("no header, suffix and multi-range pass through", () => {
  assertEquals(capRange(null), null);
  assertEquals(capRange("bytes=-500"), "bytes=-500");
  assertEquals(capRange("bytes=0-1,5-9"), "bytes=0-1,5-9");
});
