import { defineCategory } from "../define";

export const bibleStudy = defineCategory({
  id: "BIBLE_STUDY",
  label: "Bible Study",
  colors: {
    bg: "bg-purple-100",
    text: "text-purple-700",
    on: "data-[state=on]:bg-purple-100 data-[state=on]:text-purple-700",
  },
});
