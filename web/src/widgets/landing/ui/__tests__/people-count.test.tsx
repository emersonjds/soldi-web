import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PeopleCount } from "../people-count";

const answer = (reply: () => Promise<Response>) => vi.spyOn(globalThis, "fetch").mockImplementation(reply);
const people = (count: number) => async () => Response.json({ people: count });
const settled = () => act(async () => new Promise((resolve) => setTimeout(resolve, 20)));

describe("PeopleCount", () => {
  afterEach(() => vi.restoreAllMocks());

  it("says how many people use Soldi from a thousand on", async () => {
    answer(people(1000));
    render(<PeopleCount />);

    expect(await screen.findByText("1.000 pessoas usam o Soldi", { selector: ".sr-only" })).toBeInTheDocument();
  });

  it("says nothing below a thousand", async () => {
    const request = answer(people(999));
    const { container } = render(<PeopleCount />);

    await waitFor(() => expect(request).toHaveBeenCalledOnce());
    await settled();
    expect(container).toBeEmptyDOMElement();
  });

  it.each([
    ["the API refuses", async () => Response.json({ title: "Indisponível", status: 503 }, { status: 503 })],
    ["the network fails", async () => Promise.reject(new TypeError("Failed to fetch"))],
  ])("says nothing when %s", async (_case, reply) => {
    const request = answer(reply);
    const { container } = render(<PeopleCount />);

    await waitFor(() => expect(request).toHaveBeenCalledOnce());
    await settled();
    expect(container).toBeEmptyDOMElement();
  });

  it("asks only after the page has loaded", async () => {
    vi.spyOn(document, "readyState", "get").mockReturnValue("interactive");
    const request = answer(people(2500));
    render(<PeopleCount />);
    expect(request).not.toHaveBeenCalled();

    act(() => void window.dispatchEvent(new Event("load")));

    expect(await screen.findByText("2.500 pessoas usam o Soldi", { selector: ".sr-only" })).toBeInTheDocument();
  });
});
