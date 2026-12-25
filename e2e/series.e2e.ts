import { expect, test } from "./fixtures";
import { choose, newTitle, publishEvent, startNew, tapUntil } from "./steps";

test("a member who saves a Series gets its sessions in My Events", async ({
  openAs,
}) => {
  const name = newTitle("Series");
  const session = newTitle("Session");
  const [team, member] = await Promise.all([
    openAs("churchTeam"),
    openAs("member"),
  ]);

  await startNew(team, "Series");
  await team.getByRole("textbox", { name: "Name" }).fill(name);
  await team
    .getByRole("textbox", { name: "Description" })
    .fill("Written by a browser test.");
  await choose(team, "Category", /^Bible Study$/);
  await choose(team, "Church", /^St\. Mary/);
  await choose(team, "Cadence", /^Weekly$/);
  await team.getByRole("textbox", { name: "Location" }).fill("Parish hall");
  await team.getByRole("button", { name: "Create Series" }).click();
  await team.getByRole("heading", { level: 1, name }).waitFor();
  const series = team.url();

  await member.goto(series);
  const saved = member.getByRole("button", { name: "Saved", exact: true });
  await tapUntil(member.getByRole("button", { name: "Save series" }), saved);
  // Disabled until the server answers.
  await expect(saved).toBeEnabled();

  // Added after the member saved the Series: that is the point of saving it.
  await team.getByRole("link", { name: "Add Session" }).click();
  await team.getByRole("heading", { level: 1, name: "Create Event" }).waitFor();
  await publishEvent(team, { title: session, inSeries: true });

  await member.goto("/my-events");
  await expect(member.getByRole("link", { name: session })).toBeVisible();
});
