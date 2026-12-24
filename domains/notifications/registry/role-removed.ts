import { defineNotification } from "./define";
import {
  aRole,
  roleChangeData,
  roleChangeSnapshot,
  roleChangeSnapshotFor,
} from "./role";

export const roleRemoved = defineNotification({
  type: "ROLE_REMOVED",
  group: "roles",
  label: "Removed Roles",
  description: "Get notified when a role of yours is removed",
  data: roleChangeData,
  snapshot: roleChangeSnapshot,
  recipients: async (_db, { data }) => [data.userId],
  snapshotFor: roleChangeSnapshotFor,
  render: ({ resourceName, roleLabel, url }) => ({
    title: resourceName,
    body: `You're no longer ${aRole(roleLabel)}`,
    url,
  }),
  channels: ["PUSH"],
  pushDefault: true,
});
