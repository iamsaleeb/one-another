import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";

// A choice that is already made and can't be changed here (an Event's
// Church, say), drawn like the picker it would otherwise be.
export function LockedSelect({ id, label }: { id: string; label: string }) {
  return (
    <NativeSelect id={id} value="locked" disabled>
      <NativeSelectOption value="locked">{label}</NativeSelectOption>
    </NativeSelect>
  );
}
