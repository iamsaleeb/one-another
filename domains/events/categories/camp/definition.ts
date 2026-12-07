import { defineCategory } from "../define";

export const camp = defineCategory({
  id: "CAMP",
  label: "Camp",
  colors: {
    bg: "bg-orange-100",
    text: "text-orange-700",
    on: "data-[state=on]:bg-orange-100 data-[state=on]:text-orange-700",
  },
  // What a camp collects at registration depends on it, so it always takes
  // registrations, and its Attendees may come for only some of its days.
  registration: "required",
  partialDays: true,
});
