import { publishEvent } from "./event-form";
import { expect, test } from "./fixtures";
import { createSeries, newTitle, startSession, tapUntil } from "./steps";

test("a member who saves a Series gets its sessions in My Events", async ({
  openAs,
}) => {
  const name = newTitle("Series");
  const session = newTitle("Session");
  const [team, member] = await Promise.all([
    openAs("churchTeam"),
    openAs("member"),
  ]);

  const series = await createSeries(team, name);

  await member.goto(series);
  const saved = member.getByRole("button", { name: "Saved", exact: true });
  await tapUntil(member.getByRole("button", { name: "Save series" }), saved);
  // Disabled until the server answers.
  await expect(saved).toBeEnabled();

  // Added after the member saved the Series: that is the point of saving it.
  await startSession(team);
  await publishEvent(team, { title: session, inSeries: true });

  await member.goto("/my-events");
  await expect(member.getByRole("link", { name: session })).toBeVisible();
});
