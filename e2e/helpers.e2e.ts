import { expect, test } from "./fixtures";
import { openEvent, tapUntil } from "./steps";

// A request can't be approved twice, and a retry shares the database, where
// the first attempt may have left one pending or approved. So a retry asks
// about another St. George Event.
const EVENTS = [
  "New Servants Orientation Evening",
  'Parish Day Retreat — "Stillness & the City"',
];

test("an admin approves a request to help, then takes the access back", async ({
  openAs,
}, testInfo) => {
  const title = EVENTS[testInfo.retry];
  const [member, admin] = await Promise.all([
    openAs("member"),
    openAs("churchAdmin"),
  ]);

  await openEvent(member, title);
  const helpOut = member.getByRole("menuitem", { name: "Help out" });
  await tapUntil(member.getByRole("button", { name: "More options" }), helpOut);
  await helpOut.click();
  await member
    .getByRole("dialog", { name: "Help out" })
    .getByRole("button", { name: "Send request" })
    .click();
  // Shown once the server answers with a pending request.
  await expect(
    member.getByRole("button", { name: "Cancel request" })
  ).toBeVisible();

  await openEvent(admin, title);
  const manage = admin.getByRole("menuitem", { name: /^Manage helpers/ });
  await tapUntil(admin.getByRole("button", { name: "More options" }), manage);
  await manage.click();
  await admin.getByRole("link", { name: /Sara Hanna/ }).click();
  await admin.getByRole("button", { name: "Approve", exact: true }).click();
  const confirm = admin.getByRole("alertdialog", { name: "Approve request?" });
  await expect(
    confirm.getByRole("radio", { name: /Event Helper/ })
  ).toBeChecked();
  await confirm.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(admin).toHaveURL(/\/helpers$/);

  // What the server saved, not what the list showed before approving.
  await admin.reload();
  const tab = admin.getByRole("tab", { name: "Approved" });
  const approved = admin.getByRole("tabpanel", { name: "Approved" });
  await tapUntil(tab, approved);
  await expect(tab).toHaveAttribute("aria-selected", "true");
  await expect(
    approved.getByRole("link", { name: /Sara Hanna/ })
  ).toBeVisible();

  await member.reload();
  // Only those who can see the Event's attendees get this link. Checked before
  // the menu opens, which hides the rest of the page from roles.
  const responses = member.getByRole("link", { name: "View responses" });
  await expect(responses).toBeVisible();
  const viewAccess = member.getByRole("menuitem", { name: "View my access" });
  await tapUntil(
    member.getByRole("button", { name: "More options" }),
    viewAccess
  );
  await viewAccess.click();
  await expect(
    member.getByRole("dialog", { name: "Access granted" }).getByRole("alert")
  ).toContainText("Approved as Event Helper");

  await approved.getByRole("link", { name: /Sara Hanna/ }).click();
  await admin.getByRole("button", { name: "Revoke access" }).click();
  await admin
    .getByRole("alertdialog", { name: "Revoke access?" })
    .getByRole("button", { name: "Revoke", exact: true })
    .click();
  await expect(admin).toHaveURL(/\/helpers$/);

  await member.reload();
  // Shown to those without a role, so the page is ready to be judged.
  await expect(
    member.getByRole("button", { name: "Register", exact: true })
  ).toBeVisible();
  await expect(responses).toHaveCount(0);
});
