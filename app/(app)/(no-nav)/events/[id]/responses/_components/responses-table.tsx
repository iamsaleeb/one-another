"use client";

import { ExternalLink } from "@/components/external-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CsvExportButton } from "./csv-export-button";
import { QuestionType } from "@/domains/events/questions/validations";

interface Question {
  id: string;
  label: string;
  type: string;
}
interface Attendee {
  id: string;
  user: { id: string; name: string | null; email: string };
  responses: Array<{
    questionId: string;
    answer: string | null;
    fileUrl: string | null;
  }>;
}

interface ResponsesTableProps {
  questions: Question[];
  attendees: Attendee[];
  eventTitle: string;
}

export function ResponsesTable({
  questions,
  attendees,
  eventTitle,
}: ResponsesTableProps) {
  const responseMap = attendees.map((a) => ({
    name: a.user.name ?? a.user.email,
    email: a.user.email,
    responses: Object.fromEntries(
      a.responses.map((r) => [
        r.questionId,
        { answer: r.answer, fileUrl: r.fileUrl },
      ])
    ),
  }));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end">
        <CsvExportButton
          columns={questions.map((q) => ({
            id: q.id,
            label: q.label,
            type: q.type,
          }))}
          rows={responseMap}
          filename={`${eventTitle.toLowerCase().replace(/\s+/g, "-")}-responses.csv`}
        />
      </div>

      {/* One card per attendee, answers stacked: a phone has no room for a
          column per question. */}
      {attendees.length === 0 ? (
        <p className="text-muted-foreground rounded-xl border py-8 text-center text-sm">
          No responses yet.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {attendees.map((attendee) => {
            const byQuestionId = Object.fromEntries(
              attendee.responses.map((r) => [r.questionId, r])
            );

            return (
              <li key={attendee.id} className="bg-card rounded-xl border p-4">
                <div className="flex flex-col gap-0.5">
                  <span className="text-sm font-medium">
                    {attendee.user.name ?? "—"}
                  </span>
                  <span className="text-muted-foreground text-xs break-all">
                    {attendee.user.email}
                  </span>
                </div>
                {questions.length > 0 && (
                  <dl className="mt-3 flex flex-col gap-3 border-t pt-3">
                    {questions.map((q) => (
                      <div key={q.id} className="flex flex-col gap-1">
                        <dt className="text-muted-foreground text-xs">
                          {q.label}
                        </dt>
                        <dd className="text-sm">
                          <Answer type={q.type} response={byQuestionId[q.id]} />
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Answer({
  type,
  response,
}: {
  type: string;
  response: { answer: string | null; fileUrl: string | null } | undefined;
}) {
  if (!response || (!response.answer && !response.fileUrl))
    return <span className="text-muted-foreground">—</span>;

  if (type === QuestionType.YES_NO)
    return (
      <Badge variant={response.answer === "true" ? "default" : "secondary"}>
        {response.answer === "true" ? "Yes" : "No"}
      </Badge>
    );

  if (type === QuestionType.FILE_UPLOAD && response.fileUrl)
    return (
      <Button asChild variant="outline" size="sm">
        <ExternalLink href={response.fileUrl}>View file</ExternalLink>
      </Button>
    );

  return (
    <span className="break-words whitespace-pre-wrap">
      {response.answer ?? "—"}
    </span>
  );
}
