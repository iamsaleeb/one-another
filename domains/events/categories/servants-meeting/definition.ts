import { defineCategory } from "../define";

export const servantsMeeting = defineCategory({
  id: "SERVANTS_MEETING",
  label: "Servants Meeting",
  colors: {
    bg: "bg-emerald-100",
    text: "text-emerald-700",
    on: "data-[state=on]:bg-emerald-100 data-[state=on]:text-emerald-700",
  },
});
