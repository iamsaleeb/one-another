import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";

jest.mock("next/navigation", () => ({
  usePathname: jest.fn(),
  useRouter: jest.fn(),
  useSearchParams: jest.fn(),
}));

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { TopNav } from "@/components/top-nav";

const mockPush = jest.fn();
const mockBack = jest.fn();

function setupNavMocks({
  pathname = "/",
  q = "",
}: {
  pathname?: string;
  q?: string;
} = {}) {
  (usePathname as jest.Mock).mockReturnValue(pathname);
  (useRouter as jest.Mock).mockReturnValue({ push: mockPush, back: mockBack });
  (useSearchParams as jest.Mock).mockReturnValue({
    get: (key: string) => (key === "q" ? q || null : null),
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  setupNavMocks();
});

describe("TopNav — home page", () => {
  it("renders the app brand link", () => {
    render(<TopNav />);
    expect(screen.getByText("1Another")).toBeInTheDocument();
  });

  it("renders the search input", () => {
    render(<TopNav />);
    expect(screen.getByPlaceholderText(/search events/i)).toBeInTheDocument();
  });

  it("renders a link to the profile page when authenticated", () => {
    render(<TopNav user={{ name: "Test User" }} />);
    const links = screen.getAllByRole("link");
    const profileLink = links.find(
      (l) => l.getAttribute("href") === "/profile"
    );
    expect(profileLink).toBeInTheDocument();
  });

  it("renders a Sign in link when not authenticated", () => {
    render(<TopNav />);
    const links = screen.getAllByRole("link");
    const signInLink = links.find((l) => l.getAttribute("href") === "/login");
    expect(signInLink).toBeInTheDocument();
  });

  it("pre-fills search input from URL query param", () => {
    setupNavMocks({ q: "worship" });
    render(<TopNav />);
    expect(screen.getByDisplayValue("worship")).toBeInTheDocument();
  });

  it("shows a clear (X) button when search input has a value", () => {
    setupNavMocks({ q: "hello" });
    render(<TopNav />);
    expect(
      screen.getByRole("button", { name: /clear search/i })
    ).toBeInTheDocument();
  });

  it("navigates on search form submit", async () => {
    render(<TopNav />);
    const input = screen.getByPlaceholderText(/search events/i);
    await userEvent.type(input, "grace");
    const submitBtn = screen.getByRole("button", { name: /^search$/i });
    await userEvent.click(submitBtn);
    expect(mockPush).toHaveBeenCalledWith("/?q=grace");
  });

  it("navigates to / on empty search submit", async () => {
    render(<TopNav />);
    const submitBtn = screen.getByRole("button", { name: /^search$/i });
    await userEvent.click(submitBtn);
    expect(mockPush).toHaveBeenCalledWith("/");
  });
});

describe("TopNav — event detail page", () => {
  it("shows back button instead of brand link", () => {
    setupNavMocks({ pathname: "/events/evt-1" });
    render(<TopNav />);
    expect(
      screen.getByRole("button", { name: /go back/i })
    ).toBeInTheDocument();
    expect(screen.queryByText("1Another")).not.toBeInTheDocument();
  });

  it("hides the search bar on detail pages", () => {
    setupNavMocks({ pathname: "/events/evt-1" });
    render(<TopNav />);
    expect(
      screen.queryByPlaceholderText(/search events/i)
    ).not.toBeInTheDocument();
  });

  it("calls router.back() when the back button is clicked on an event detail", async () => {
    setupNavMocks({ pathname: "/events/evt-1" });
    render(<TopNav />);
    await userEvent.click(screen.getByRole("button", { name: /go back/i }));
    expect(mockBack).toHaveBeenCalled();
  });
});

describe("TopNav — church detail page", () => {
  it("shows back button on church detail page", () => {
    setupNavMocks({ pathname: "/churches/ch-1" });
    render(<TopNav />);
    expect(
      screen.getByRole("button", { name: /go back/i })
    ).toBeInTheDocument();
  });

  it("calls router.back() when back button is clicked on church detail", async () => {
    setupNavMocks({ pathname: "/churches/ch-1" });
    render(<TopNav />);
    await userEvent.click(screen.getByRole("button", { name: /go back/i }));
    expect(mockBack).toHaveBeenCalled();
  });
});

describe("TopNav — user avatar initials (getInitials)", () => {
  it("shows two initials from a full name", () => {
    render(<TopNav user={{ name: "Jane Doe" }} />);
    expect(screen.getByText("JD")).toBeInTheDocument();
  });

  it("shows first two characters for a single-word name", () => {
    render(<TopNav user={{ name: "Jane" }} />);
    expect(screen.getByText("JA")).toBeInTheDocument();
  });

  it("falls back to email initial when name is absent", () => {
    render(<TopNav user={{ email: "test@example.com" }} />);
    expect(screen.getByText("T")).toBeInTheDocument();
  });

  it('shows "?" when user is provided but has no name or email', () => {
    render(<TopNav user={{}} />);
    expect(screen.getByText("?")).toBeInTheDocument();
  });
});

describe("TopNav — screens under the Manage hub", () => {
  it("links back to the hub instead of going back through history", () => {
    setupNavMocks({ pathname: "/manage/events" });
    render(<TopNav />);
    expect(screen.getByRole("link", { name: /go back/i })).toHaveAttribute(
      "href",
      "/manage"
    );
    expect(screen.queryByText("1Another")).not.toBeInTheDocument();
  });
});

describe("TopNav — what each screen gets", () => {
  it.each([
    ["/", true],
    ["/churches", true],
    ["/my-events", false],
    ["/inbox", false],
    ["/manage", false],
  ])("on %s, search shown is %s", (pathname, shown) => {
    setupNavMocks({ pathname });
    render(<TopNav />);
    expect(!!screen.queryByPlaceholderText(/search events/i)).toBe(shown);
  });

  it("shows its actions beside the profile, but not beside a back arrow", () => {
    const { rerender } = render(<TopNav actions={<button>Create</button>} />);
    expect(screen.getByText("Create")).toBeInTheDocument();
    setupNavMocks({ pathname: "/events/evt-1" });
    rerender(<TopNav actions={<button>Create</button>} />);
    expect(screen.queryByText("Create")).not.toBeInTheDocument();
  });
});

// The bar can still be waiting to hydrate when someone taps a link. The path
// is then the new screen's, while the HTML is from the page that was loaded.
describe("TopNav — hydrating after a tap", () => {
  // jsdom has no navigation timing.
  const loadedAt = (address: string) =>
    Object.assign(performance, {
      getEntriesByType: () => [{ name: address }],
    });
  afterEach(() => {
    Reflect.deleteProperty(performance, "getEntriesByType");
    document.body.replaceChildren();
  });

  async function hydrateAfterTap(from: string, q = "") {
    setupNavMocks({ pathname: from, q });
    // Before rendering: this server, unlike a real one, has a window.
    loadedAt(`http://localhost${from}${q ? `?q=${q}` : ""}`);
    const container = document.createElement("div");
    document.body.append(container);
    container.innerHTML = renderToString(<TopNav />);
    setupNavMocks({ pathname: "/events/e1" });
    const onRecoverableError = jest.fn();
    await act(async () => {
      hydrateRoot(container, <TopNav />, { onRecoverableError });
      await Promise.resolve();
    });
    return onRecoverableError;
  }

  it.each([[""], ["youth"]])(
    "matches the page loaded with search %p, then shows the new screen's bar",
    async (q) => {
      const mismatch = await hydrateAfterTap("/", q);
      expect(mismatch).not.toHaveBeenCalled();
      expect(
        screen.getByRole("button", { name: "Go back" })
      ).toBeInTheDocument();
      expect(screen.queryByPlaceholderText(/search events/i)).toBeNull();
    }
  );
});
