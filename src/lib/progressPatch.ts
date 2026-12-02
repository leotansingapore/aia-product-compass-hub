/** True when a progress write only records that the lesson was read: its failure costs the learner nothing they did. */
export function onlyMarksRead(patch: object): boolean {
  const keys = Object.keys(patch);
  return keys.length > 0 && keys.every((k) => k === "read_at");
}
