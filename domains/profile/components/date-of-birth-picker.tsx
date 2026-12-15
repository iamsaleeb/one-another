"use client";

import { useState } from "react";
import { format, parse } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

// Stored as yyyy-MM-dd, the format the profile actions parse.
const STORED = "yyyy-MM-dd";

export interface DateOfBirthPickerProps {
  id: string;
  value: string | undefined;
  onChange: (value: string | undefined) => void;
  invalid?: boolean;
}

// A date of birth: a field-styled button that opens a calendar with a year
// dropdown, limited to past dates.
export function DateOfBirthPicker({
  id,
  value,
  onChange,
  invalid,
}: DateOfBirthPickerProps) {
  const [open, setOpen] = useState(false);
  const date = value ? parse(value, STORED, new Date()) : undefined;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          aria-invalid={invalid}
          type="button"
          variant="field"
          data-placeholder={date ? undefined : ""}
        >
          <CalendarIcon className="opacity-70" />
          {date ? format(date, "d MMMM yyyy") : "Select date"}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          captionLayout="dropdown-years"
          selected={date}
          onSelect={(next) => {
            onChange(next ? format(next, STORED) : undefined);
            setOpen(false);
          }}
          disabled={(day) => day > new Date()}
          startMonth={new Date(1920, 0)}
          endMonth={new Date()}
          defaultMonth={date ?? new Date(new Date().getFullYear() - 25, 0)}
        />
      </PopoverContent>
    </Popover>
  );
}
