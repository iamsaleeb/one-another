import type { Question } from "../../questions/validations";
import {
  answerProblem,
  chosenDays,
  cleanAnswer,
  collectsAnything,
  openDays,
  registrationFormValues,
  registrationSteps,
  registrationSummary,
  stepProblem,
  whatItCollects,
  type Collects,
  type StoredRegistration,
} from "../rules";

const question = (over: Partial<Question> = {}): Question => ({
  id: "q1",
  type: "SHORT_TEXT",
  label: "Church?",
  options: [],
  required: false,
  ...over,
});

const collects = (over: Partial<Collects> = {}): Collects => ({
  phone: false,
  notes: false,
  days: [],
  questions: [],
  ...over,
});

const stored = (
  over: Partial<StoredRegistration> = {}
): StoredRegistration => ({
  phone: null,
  notes: null,
  selectedDays: [],
  responses: {},
  ...over,
});

const DAYS = ["2030-06-01", "2030-06-02", "2030-06-03"];

describe("days", () => {
  const camp = {
    allowPartialDays: true,
    datetime: new Date("2030-06-01T10:00:00.000Z"),
    endDatetime: new Date("2030-06-03T15:00:00.000Z"),
    timezone: null,
  };

  it("opens every day of an Event open to partial days, and no other's", () => {
    expect(openDays(camp)).toEqual(DAYS);
    expect(openDays({ ...camp, allowPartialDays: false })).toEqual([]);
    expect(openDays({ ...camp, endDatetime: null })).toEqual([]);
  });

  it("keeps chosen days the Event has, in order and once", () => {
    expect(chosenDays(DAYS, [DAYS[2], "2030-07-01", DAYS[0], DAYS[2]])).toEqual(
      [DAYS[0], DAYS[2]]
    );
    expect(chosenDays(DAYS)).toEqual([]);
  });

  it("gathers what an Event collects", () => {
    const questions = [question()];
    expect(
      whatItCollects(
        { ...camp, collectPhone: true, collectNotes: false },
        questions
      )
    ).toEqual({ phone: true, notes: false, days: DAYS, questions });
  });
});

describe("answers", () => {
  it("keeps only what the question's type takes", () => {
    const given = { answer: "  hi ", fileUrl: "https://x.test/f" };
    expect(cleanAnswer({ type: "SHORT_TEXT" }, given)).toEqual({
      answer: "hi",
      fileUrl: null,
    });
    expect(cleanAnswer({ type: "FILE_UPLOAD" }, given)).toEqual({
      answer: null,
      fileUrl: "https://x.test/f",
    });
  });

  it("is missing only when the question is required", () => {
    expect(answerProblem(question({ required: true }), { answer: "  " })).toBe(
      "missing"
    );
    expect(answerProblem(question({ required: true }))).toBe("missing");
    expect(answerProblem(question(), { answer: null })).toBeNull();
  });

  it.each([
    ["SHORT_TEXT", "a".repeat(200), "a".repeat(201)],
    ["LONG_TEXT", "a".repeat(2000), "a".repeat(2001)],
    ["YES_NO", "false", "maybe"],
    ["MULTIPLE_CHOICE", "Red", "Blue"],
  ] as const)("checks a %s answer fits", (type, good, bad) => {
    const q = question({ type, options: ["Red"] });
    expect(answerProblem(q, { answer: good })).toBeNull();
    expect(answerProblem(q, { answer: bad })).toBe("invalid");
  });
});

describe("registrationSteps", () => {
  it("has details first, then each question", () => {
    const q = question();
    expect(
      registrationSteps(collects({ phone: true, questions: [q] }))
    ).toEqual([{ kind: "details" }, { kind: "question", question: q }]);
  });

  it("skips details when only questions are asked", () => {
    const q = question();
    expect(registrationSteps(collects({ questions: [q] }))).toEqual([
      { kind: "question", question: q },
    ]);
  });

  it("still has a step to register from when nothing is collected", () => {
    expect(registrationSteps(collects())).toEqual([{ kind: "details" }]);
    expect(collectsAnything(collects())).toBe(false);
    expect(collectsAnything(collects({ days: DAYS }))).toBe(true);
    expect(collectsAnything(collects({ questions: [question()] }))).toBe(true);
  });
});

describe("registrationFormValues", () => {
  it("starts a new Registration blank, with every day ticked", () => {
    expect(
      registrationFormValues(
        collects({ days: DAYS, questions: [question()] }),
        null
      )
    ).toEqual({
      phone: "",
      notes: "",
      selectedDays: DAYS,
      responses: { q1: { answer: null, fileUrl: null } },
    });
  });

  it("ticks every day for someone who registered before days could be chosen", () => {
    expect(
      registrationFormValues(collects({ days: DAYS }), stored()).selectedDays
    ).toEqual(DAYS);
  });

  it("drops days the Event no longer has, and asks again when none are left", () => {
    const form = (selectedDays: string[]) =>
      registrationFormValues(
        collects({ days: DAYS }),
        stored({ selectedDays })
      );

    expect(form(["2030-05-31", DAYS[1]]).selectedDays).toEqual([DAYS[1]]);
    expect(form(["2030-05-31"]).selectedDays).toEqual([]);
    expect(
      stepProblem(
        { kind: "details" },
        collects({ days: DAYS }),
        form(["2030-05-31"])
      )
    ).toMatchObject({ field: "selectedDays" });
  });
});

describe("stepProblem", () => {
  it("names the field a required answer is missing from", () => {
    const text = question({ required: true });
    const file = question({ id: "q2", type: "FILE_UPLOAD", required: true });
    const asks = collects({ questions: [text, file] });
    const blank = registrationFormValues(asks, null);

    expect(
      stepProblem({ kind: "question", question: text }, asks, blank)
    ).toEqual({
      field: "responses.q1.answer",
      message: "This field is required.",
    });
    expect(
      stepProblem({ kind: "question", question: file }, asks, blank)
    ).toMatchObject({ field: "responses.q2.fileUrl" });
  });

  it("refuses an answer that doesn't fit, and passes one that does", () => {
    const q = question({ type: "MULTIPLE_CHOICE", options: ["Red"] });
    const asks = collects({ questions: [q] });
    const check = (answer: string) =>
      stepProblem({ kind: "question", question: q }, asks, {
        responses: { q1: { answer } },
      });

    expect(check("Blue")).toMatchObject({
      message: "This answer isn't valid.",
    });
    expect(check("Red")).toBeNull();
  });

  it("asks for no day when the Event offers none", () => {
    expect(stepProblem({ kind: "details" }, collects(), {})).toBeNull();
  });
});

describe("registrationSummary", () => {
  it("shows everything given, worded for reading", () => {
    const asks = collects({
      phone: true,
      notes: true,
      days: DAYS,
      questions: [
        question(),
        question({ id: "q2", type: "YES_NO", label: "Driving?" }),
        question({ id: "q3", type: "FILE_UPLOAD", label: "Form" }),
        question({ id: "q4", label: "Unanswered" }),
      ],
    });
    const summary = registrationSummary(
      asks,
      stored({
        phone: "0491 570 006",
        notes: "Vegetarian",
        selectedDays: [DAYS[0]],
        responses: {
          q1: { answer: "St Mark's", fileUrl: null },
          q2: { answer: "false", fileUrl: null },
          q3: { answer: null, fileUrl: "https://x.test/f" },
        },
      })
    );

    expect(summary.map(({ key, value }) => [key, value])).toEqual([
      ["days", expect.stringContaining("June")],
      ["phone", "0491 570 006"],
      ["notes", "Vegetarian"],
      ["q1", "St Mark's"],
      ["q2", "No"],
      ["q3", "File uploaded"],
    ]);
  });

  it("leaves out what the Event no longer collects", () => {
    expect(
      registrationSummary(
        collects(),
        stored({ phone: "0491 570 006", selectedDays: [DAYS[0]] })
      )
    ).toEqual([]);
  });
});
