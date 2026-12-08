"use client";

import { Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { shareTextFile } from "@/lib/native/share-file";

interface Column {
  id: string;
  label: string;
  type: string;
}
interface AttendeeRow {
  name: string;
  email: string;
  responses: Record<string, { answer: string | null; fileUrl: string | null }>;
}

interface CsvExportButtonProps {
  columns: Column[];
  rows: AttendeeRow[];
  filename?: string;
}

function escapeCell(value: string): string {
  if (value.includes(",") || value.includes('"') || value.includes("\n")) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function CsvExportButton({
  columns,
  rows,
  filename = "responses.csv",
}: CsvExportButtonProps) {
  async function handleExport() {
    const headers = ["Name", "Email", ...columns.map((c) => c.label)];
    const csvRows = rows.map((row) => {
      const cells = [
        row.name,
        row.email,
        ...columns.map((col) => {
          const r = row.responses[col.id];
          if (!r) return "—";
          if (r.fileUrl) return r.fileUrl;
          return r.answer ?? "—";
        }),
      ];
      return cells.map(escapeCell).join(",");
    });

    const csv = [headers.map(escapeCell).join(","), ...csvRows].join("\n");
    try {
      await shareTextFile({
        filename,
        contents: csv,
        mimeType: "text/csv;charset=utf-8;",
      });
    } catch (error) {
      // Closing the share sheet without picking anything is not a failure.
      if (error instanceof Error && /cancel/i.test(error.message)) return;
      toast.error("Couldn't export the responses");
    }
  }

  return (
    <Button variant="outline" size="sm" onClick={handleExport}>
      <Download className="mr-1.5 size-4" />
      Export CSV
    </Button>
  );
}
