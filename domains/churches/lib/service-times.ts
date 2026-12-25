import type { DayOfWeek, ServiceTimeType } from "@prisma/client";

// In the order of the week, which the Services tab follows.
export const DAY_LABELS: Record<DayOfWeek, string> = {
  SUNDAY: "Sunday",
  MONDAY: "Monday",
  TUESDAY: "Tuesday",
  WEDNESDAY: "Wednesday",
  THURSDAY: "Thursday",
  FRIDAY: "Friday",
  SATURDAY: "Saturday",
};

export const SERVICE_TYPE_LABELS: Record<ServiceTimeType, string> = {
  MORNING: "Morning",
  AFTERNOON: "Afternoon",
  EVENING: "Evening",
  MIDWEEK: "Midweek",
  YOUTH: "Youth",
  OTHER: "Other",
};

export interface ServiceDay<T> {
  day: DayOfWeek;
  label: string;
  services: T[];
}

// A Church's services under the days that have any, from Sunday on.
export function groupByDay<T extends { day: DayOfWeek }>(
  services: T[]
): Array<ServiceDay<T>> {
  return (Object.keys(DAY_LABELS) as DayOfWeek[])
    .map((day) => ({
      day,
      label: DAY_LABELS[day],
      services: services.filter((service) => service.day === day),
    }))
    .filter((group) => group.services.length > 0);
}
