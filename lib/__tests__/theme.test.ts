import { readdirSync, readFileSync } from "fs";
import { join } from "path";

// components/ui is not linted, so its half of the one-theme rule (ADR 0005) is
// checked here.
describe("theme", () => {
  const folder = join(process.cwd(), "components/ui");
  const files = readdirSync(folder).filter((file) => file.endsWith(".tsx"));

  it.each(files)("components/ui/%s has no dark: classes", (file) => {
    expect(readFileSync(join(folder, file), "utf8")).not.toMatch(
      /[\s"'`:]dark:/
    );
  });
});
