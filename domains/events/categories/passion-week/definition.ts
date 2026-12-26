import { passionWeek } from "@/lib/coptic-calendar";
import { defineCategory } from "../define";

// What happens around the services of Passion Week, such as palm weaving or a
// youth day. The services themselves are the Church's (see domains/services).
export const passionWeekCategory = defineCategory({
  id: "PASSION_WEEK",
  label: "Passion Week",
  tone: "teal",
  season: passionWeek,
});
