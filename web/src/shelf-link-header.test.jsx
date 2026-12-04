import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import App from "./App";

// The header's Shelf link back to the Demo Shelf (owner, 2026-12-03): <ShelfLink/> in the TopMenu asks this lab's GET /api/shelf, which answers from SHELF_URL.
function withShelf(payload) {
  const res = (body, status = 200) => ({ ok: status < 400, status, headers: { get: () => "application/json" }, json: async () => body, text: async () => JSON.stringify(body) });
  globalThis.fetch = vi.fn(async (url) => (url === "/api/shelf" ? res(payload) : res({}, 404)));
}
afterEach(() => { vi.restoreAllMocks(); window.location.hash = ""; });

describe("Shelf link in the header", () => {
  it("shows exactly one Shelf link, to the URL /api/shelf answers, opening in a new tab", async () => {
    withShelf({ shelfUrl: "https://shelf.example:8443/demo-shelf" });
    render(<App />);
    const bar = within(await screen.findByTestId("top-menu"));
    const link = await bar.findByRole("link", { name: "Shelf" });
    expect(link).toHaveAttribute("href", "https://shelf.example:8443/demo-shelf");
    expect(link).toHaveAttribute("target", "_blank");
    expect(screen.getAllByRole("link", { name: "Shelf" })).toHaveLength(1);
  });

  it("shows no Shelf link when /api/shelf has no URL (never a broken link)", async () => {
    withShelf({ shelfUrl: null });
    render(<App />);
    await screen.findByTestId("top-menu");
    await vi.waitFor(() => expect(globalThis.fetch.mock.calls.some(([u]) => u === "/api/shelf")).toBe(true));
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole("link", { name: "Shelf" })).toBeNull();
  });
});
