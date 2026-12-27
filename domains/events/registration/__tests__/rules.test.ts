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
  stepProblems,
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
  days: [],
  questions: [],
  ...over,
});

const stored = (
  over: Partial<StoredRegistration> = {}
): StoredRegistration => ({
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
    expect(
      chosenDays(DAYS, [DAYS[2]!, "2030-07-01", DAYS[0]!, DAYS[2]!])
    ).toEqual([DAYS[0], DAYS[2]]);
    expect(chosenDays(DAYS)).toEqual([]);
  });

  it("gathers what an Event collects", () => {
    const questions = [question()];
    expect(whatItCollects(camp, questions)).toEqual({ days: DAYS, questions });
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
    ["PHONE", "0491 570 006", "1".repeat(31)],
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
  const typed = (id: string) => question({ id });
  const ids = (questions: Question[]) =>
    registrationSteps(collects({ questions })).map((step) =>
      step.kind === "questions" ? step.questions.map((q) => q.id) : step.kind
    );

  it("asks for days first, on their own", () => {
    const q = typed("q1");
    expect(registrationSteps(collects({ days: DAYS, questions: [q] }))).toEqual(
      [{ kind: "days" }, { kind: "questions", questions: [q] }]
    );
  });

  it("puts neighbouring typed questions together, at most three", () => {
    expect(
      ids([
        question({ id: "a", type: "PHONE" }),
        question({ id: "b", type: "LONG_TEXT" }),
        typed("c"),
        typed("d"),
      ])
    ).toEqual([["a", "b", "c"], ["d"]]);
  });

  it("gives other questions a screen each, in the order asked", () => {
    expect(
      ids([
        typed("a"),
        question({ id: "b", type: "YES_NO" }),
        question({ id: "c", type: "FILE_UPLOAD" }),
        typed("d"),
      ])
    ).toEqual([["a"], ["b"], ["c"], ["d"]]);
  });

  it("still has a step to register from when nothing is collected", () => {
    expect(registrationSteps(collects())).toEqual([
      { kind: "questions", questions: [] },
    ]);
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

    expect(form(["2030-05-31", DAYS[1]!]).selectedDays).toEqual([DAYS[1]]);
    expect(form(["2030-05-31"]).selectedDays).toEqual([]);
    expect(
      stepProblems(
        { kind: "days" },
        collects({ days: DAYS }),
        form(["2030-05-31"])
      )
    ).toEqual([expect.objectContaining({ field: "selectedDays" })]);
    expect(
      stepProblems({ kind: "days" }, collects({ days: DAYS }), form(DAYS))
    ).toEqual([]);
  });

  it("starts a new Registration with the phone number from the profile", () => {
    const asks = collects({
      questions: [question({ type: "PHONE" }), question({ id: "q2" })],
    });

    expect(registrationFormValues(asks, null, "0491").responses).toEqual({
      q1: { answer: "0491", fileUrl: null },
      q2: { answer: null, fileUrl: null },
    });
    // One they cleared stays cleared.
    expect(registrationFormValues(asks, stored(), "0491").responses).toEqual({
      q1: { answer: null, fileUrl: null },
      q2: { answer: null, fileUrl: null },
    });
  });
});

describe("stepProblems", () => {
  it("names every field on the screen that needs an answer", () => {
    const questions = [
      question({ required: true }),
      question({ id: "q2" }),
      question({ id: "q3", type: "FILE_UPLOAD", required: true }),
    ];
    const asks = collects({ questions });

    expect(
      stepProblems(
        { kind: "questions", questions },
        asks,
        registrationFormValues(asks, null)
      )
    ).toEqual([
      { field: "responses.q1.answer", message: "This field is required." },
      { field: "responses.q3.fileUrl", message: "This field is required." },
    ]);
  });

  it("refuses an answer that doesn't fit, and passes one that does", () => {
    const questions = [question({ type: "MULTIPLE_CHOICE", options: ["Red"] })];
    const check = (answer: string) =>
      stepProblems({ kind: "questions", questions }, collects({ questions }), {
        responses: { q1: { answer } },
      });

    expect(check("Blue")).toEqual([
      { field: "responses.q1.answer", message: "This answer isn't valid." },
    ]);
    expect(check("Red")).toEqual([]);
  });
});

describe("registrationSummary", () => {
  it("shows everything given, worded for reading", () => {
    const asks = collects({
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
        selectedDays: [DAYS[0]!],
        responses: {
          q1: { answer: "St Mark's", fileUrl: null },
          q2: { answer: "false", fileUrl: null },
          q3: { answer: null, fileUrl: "https://x.test/f" },
        },
      })
    );

    expect(summary.map(({ key, value }) => [key, value])).toEqual([
      ["days", expect.stringContaining("June")],
      ["q1", "St Mark's"],
      ["q2", "No"],
      ["q3", "File uploaded"],
    ]);
  });

  it("leaves out what the Event no longer collects", () => {
    expect(
      registrationSummary(
        collects(),
        stored({
          selectedDays: [DAYS[0]!],
          responses: { gone: { answer: "x", fileUrl: null } },
        })
      )
    ).toEqual([]);
  });
});
