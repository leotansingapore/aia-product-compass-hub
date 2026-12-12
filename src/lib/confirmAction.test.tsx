import { describe, it, expect } from "vitest";
import { render, screen, fireEvent, act, waitFor } from "@testing-library/react";
import { confirmAction } from "./confirmAction";
import { ConfirmActionHost } from "@/components/admin/ConfirmActionDialog";

const ask = () => confirmAction({ title: "Delete card?", description: "This cannot be undone.", confirmLabel: "Delete card" });

describe("confirmAction", () => {
  it("resolves true on the confirm button and false on Cancel", async () => {
    render(<ConfirmActionHost />);
    let p!: Promise<boolean>;
    act(() => { p = ask(); });
    fireEvent.click(await screen.findByRole("button", { name: "Delete card" }));
    await expect(p).resolves.toBe(true);

    act(() => { p = ask(); });
    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    await expect(p).resolves.toBe(false);
  });

  it("a second ask resolves the unanswered first one false", async () => {
    render(<ConfirmActionHost />);
    let first!: Promise<boolean>, second!: Promise<boolean>;
    act(() => { first = ask(); });
    act(() => { second = ask(); });
    await expect(first).resolves.toBe(false);
    fireEvent.click(await screen.findByRole("button", { name: "Delete card" }));
    await expect(second).resolves.toBe(true);
  });

  it("gives focus back to the element that asked when it closes", async () => {
    render(<><button>Reset progress</button><ConfirmActionHost /></>);
    const opener = screen.getByRole("button", { name: "Reset progress" });
    opener.focus();
    let p!: Promise<boolean>;
    act(() => { p = ask(); });
    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    await expect(p).resolves.toBe(false);
    await waitFor(() => expect(document.activeElement).toBe(opener));
  });
});
