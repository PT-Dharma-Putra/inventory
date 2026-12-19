import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import DashboardError from "./error";

vi.mock("@/domains/auth/components/LaporMasalahModal", () => ({ default: () => <div>modal-lapor</div> }));

describe("dashboard error boundary", () => {
  it("retries, opens report modal, hides raw message", () => {
    const retry = vi.fn();
    const error = Object.assign(new Error("secret boom"), { digest: "abc123" });
    render(<DashboardError error={error} unstable_retry={retry} />);
    expect(screen.queryByText(/secret boom/)).toBeNull();
    expect(screen.getByText("Kode: abc123")).not.toBeNull();
    fireEvent.click(screen.getByText("Coba lagi"));
    expect(retry).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByText("Laporkan masalah"));
    expect(screen.getByText("modal-lapor")).not.toBeNull();
  });
});
