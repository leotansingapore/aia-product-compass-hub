/** Plain base canvas behind the CMFAS hub workspace; always sits behind `relative z-10` content. */
export function CMFASWorkspaceBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      <div className="absolute inset-0 bg-background" />
    </div>
  );
}
