import { publishEvent } from "./event-form";
import { expect, test } from "./fixtures";
import {
  choose,
  createSeries,
  isMissing,
  newPerson,
  newTitle,
  shownText,
  startSession,
  tapUntil,
} from "./steps";

test("a member who saves a Series gets its sessions in My Events", async ({
  openAs,
}) => {
  const name = newTitle("Series");
  const session = newTitle("Session");
  const team = await openAs("churchTeam");
  // Someone new, as My Events shows only the first of many.
  const member = await newPerson(openAs, "Sherine Fahim");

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

test("a Series is edited", async ({ openAs }) => {
  const name = newTitle("Course");
  const renamed = newTitle("Renamed course");
  const [team, guest] = await Promise.all([
    openAs("churchTeam"),
    openAs("guest"),
  ]);
  const series = await createSeries(team, name);
  await team.getByRole("link", { name: "Edit series" }).click();
  await team.getByRole("heading", { level: 1, name: "Edit Series" }).waitFor();
  await team.getByRole("textbox", { name: "Name" }).fill(renamed);
  await choose(team, "Cadence", /^Monthly$/);
  await team.getByRole("textbox", { name: "Location" }).fill("Upper room");
  await team.getByRole("button", { name: "Save Changes" }).click();
  await expect(team).toHaveURL(series);

  await guest.goto(series);
  await expect(
    guest.getByRole("heading", { level: 1, name: renamed })
  ).toBeVisible();
  await expect(shownText(guest, "Monthly")).toBeVisible();
  await expect(shownText(guest, "Upper room")).toBeVisible();
});

test("deleting a Series keeps its sessions", async ({ openAs }) => {
  const name = newTitle("Ending");
  const session = newTitle("Kept session");
  const [team, guest] = await Promise.all([
    openAs("churchTeam"),
    openAs("guest"),
  ]);
  const series = await createSeries(team, name);
  await startSession(team);
  const event = await publishEvent(team, { title: session, inSeries: true });
  await guest.goto(event);
  await expect(shownText(guest, "Part of Series")).toBeVisible();

  await team.goto(series);
  const dialog = team.getByRole("alertdialog", { name: "Delete this series?" });
  await tapUntil(team.getByRole("button", { name: "Delete series" }), dialog);
  await dialog.getByRole("button", { name: "Delete series" }).click();
  await expect(team).toHaveURL("/manage/events");

  await guest.reload();
  await expect(
    guest.getByRole("heading", { level: 1, name: session })
  ).toBeVisible();
  await expect(shownText(guest, "Parish hall")).toBeVisible();
  await expect(guest.getByText("Part of Series")).toHaveCount(0);
  expect(await isMissing(guest, series)).toBe(true);
});

test("someone saves one session, then all, then none", async ({ openAs }) => {
  const name = newTitle("Saved course");
  const session = newTitle("Session");
  const [team, member] = await Promise.all([
    openAs("churchTeam"),
    openAs("member"),
  ]);
  const series = await createSeries(team, name);
  await startSession(team);
  const event = await publishEvent(team, { title: session, inSeries: true });

  const button = (label: string) =>
    member.getByRole("button", { name: label, exact: true });
  // Picks `option` from the menu, and waits for the server's answer.
  const pick = async (
    from: string,
    role: "menuitemradio" | "menuitem",
    option: string,
    to: string
  ) => {
    const item = member.getByRole(role, { name: option });
    await tapUntil(button(from), item);
    await item.click();
    await expect(button(to)).toBeEnabled();
  };
  const seriesIs = async (label: string) => {
    await member.goto(series);
    await expect(button(label)).toBeVisible();
    await member.goto(event);
  };

  await member.goto(event);
  await pick("Save", "menuitemradio", "This session", "Saved");
  await seriesIs("Save series");
  await pick("Saved", "menuitemradio", "All sessions", "Saved all sessions");
  await seriesIs("Saved");
  await pick("Saved all sessions", "menuitem", "Remove from saved", "Save");
  await seriesIs("Save series");
  await expect(button("Save")).toBeVisible();
});
