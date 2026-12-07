import { defineCategory } from "../define";

export const youthMeeting = defineCategory({
  id: "YOUTH_MEETING",
  label: "Youth Meeting",
  colors: {
    bg: "bg-blue-100",
    text: "text-blue-700",
    on: "data-[state=on]:bg-blue-100 data-[state=on]:text-blue-700",
  },
});
