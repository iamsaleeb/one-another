import { defineNotification } from "./define";
import {
  aRole,
  roleChangeData,
  roleChangeSnapshot,
  roleChangeSnapshotFor,
} from "./role";

// A role given directly; an approved request is ROLE_REQUEST_OUTCOME's news.
export const roleGranted = defineNotification({
  type: "ROLE_GRANTED",
  group: "roles",
  label: "New Roles",
  description: "Get notified when you're given a role",
  data: roleChangeData,
  snapshot: roleChangeSnapshot,
  recipients: async (_db, { data }) => [data.userId],
  snapshotFor: roleChangeSnapshotFor,
  render: ({ resourceName, roleLabel, url }) => ({
    title: resourceName,
    body: `You're now ${aRole(roleLabel)}`,
    url,
  }),
  channels: ["PUSH"],
  pushDefault: true,
});
