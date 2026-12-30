import { expect, test } from "./fixtures";
import { newPerson, openChurch, openTab, tapUntil } from "./steps";

test("following a Church brings its Events to Home", async ({ openAs }) => {
  const person = await newPerson(openAs, "Verena Samy");
  const follow = person.getByRole("button", { name: "Follow", exact: true });
  const following = person.getByRole("button", {
    name: "Following",
    exact: true,
  });
  await openChurch(person, /St\. George/);
  await tapUntil(follow, following);
  // Disabled until the server answers.
  await expect(following).toBeEnabled();

  await person.goto("/");
  const theirs = await openTab(person, "Your churches");
  await expect(
    theirs.getByRole("link", { name: "New Servants Orientation Evening" })
  ).toBeVisible();
  // One of St. Mary's, which they don't follow.
  await expect(
    theirs.getByRole("link", { name: "Carols Around the Neighbourhood" })
  ).toHaveCount(0);

  await openChurch(person, /St\. George/);
  await tapUntil(following, follow);
  await expect(follow).toBeEnabled();
  await person.goto("/");
  await expect(await openTab(person, "Your churches")).toContainText(
    "No upcoming events from churches you follow"
  );
});
