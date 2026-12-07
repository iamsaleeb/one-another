import { z } from "zod";

// Upper bounds for user-entered text and numbers. Generous enough not to bite
// real use; they exist so one request can't store megabytes of text.
export const LIMITS = {
  personName: 80,
  title: 120,
  shortText: 200, // location, host, question labels and options, agenda titles
  description: 5000,
  agendaDescription: 1000,
  message: 500, // cancellation reasons
  notes: 1000,
  phone: 30,
  shortAnswer: 200,
  longAnswer: 2000,
  questions: 30,
  options: 20,
  agendaItems: 100,
  routeStops: 50,
  bring: 500, // what to bring to a carols Event
  capacity: 10000,
} as const;

// Trimmed text with a maximum length. Trimming first means whitespace alone
// fails a `.min(1)` the caller adds.
export function text(max: number) {
  return z.string().trim().max(max, `Must be ${max} characters or fewer`);
}
