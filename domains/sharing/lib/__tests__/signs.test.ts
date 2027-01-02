/** @jest-environment node */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { EMOJI_URL, withoutUndrawableSigns } from "../signs";

const fetched = jest.spyOn(globalThis, "fetch");
const EXISTS = new Response(null, { status: 200 });
const MISSING = new Response(null, { status: 404 });

beforeEach(() => {
  fetched.mockReset().mockResolvedValue(EXISTS);
});
afterAll(() => {
  fetched.mockRestore();
});

it.each([
  ["★ Youth Camp ★", "Youth Camp"],
  ["Youth ✦ Camp", "Youth Camp"],
  ["(Youth) ❖ Camp!", "(Youth) Camp!"],
  ["St‑Mark", "St-Mark"],
])("turns %s into %s", async (text, expected) => {
  expect(await withoutUndrawableSigns(text)).toBe(expected);
  expect(fetched).not.toHaveBeenCalled();
});

it.each(["Camp → ① • № ½ ♪", "Camp – “Youth” & Friends’", "시드니 교회"])(
  "keeps %s",
  async (text) => {
    expect(await withoutUndrawableSigns(text)).toBe(text);
  }
);

it("keeps an emoji the renderer's set has", async () => {
  expect(await withoutUndrawableSigns("Camp 🎉 ✝️")).toBe("Camp 🎉 ✝️");
  expect(fetched.mock.calls.map(([url]) => url)).toEqual([
    `${EMOJI_URL}1f389.svg`,
    `${EMOJI_URL}271d.svg`,
  ]);
});

it("leaves out one it lacks, whole", async () => {
  fetched.mockImplementation(async (url) =>
    (url as string).includes("1f642") ? MISSING : EXISTS
  );
  expect(await withoutUndrawableSigns("Youth 🙂‍↔️ Camp 🎉")).toBe(
    "Youth Camp 🎉"
  );
  expect(fetched).toHaveBeenCalledWith(
    `${EMOJI_URL}1f642-200d-2194-fe0f.svg`,
    expect.anything()
  );
});

it("leaves out emoji that can't be fetched", async () => {
  fetched.mockRejectedValue(new Error("unreachable"));
  expect(await withoutUndrawableSigns("Camp 🎉")).toBe("Camp");
});

it("gives null when nothing is left", async () => {
  expect(await withoutUndrawableSigns("★★")).toBeNull();
  expect(await withoutUndrawableSigns(null)).toBeNull();
});

// Asking about another set than the renderer draws from would be no use.
it("asks the set the renderer draws from", () => {
  const renderer = join(
    dirname(require.resolve("next/package.json")),
    "dist/compiled/@vercel/og/index.node.js"
  );
  expect(readFileSync(renderer, "utf8")).toContain(
    `twemoji: (code) => "${EMOJI_URL}"`
  );
});
