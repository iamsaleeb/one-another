import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";

interface ControlProps {
  id: string;
  "aria-labelledby": string;
  "aria-describedby"?: string;
}

interface ChoiceCardProps {
  id: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  disabled?: boolean;
  invalid?: boolean;
  // The Switch, Checkbox or RadioGroupItem. Spread the props on it, so it is
  // named by the title and the whole card toggles it.
  children: (control: ControlProps) => React.ReactNode;
}

// A boxed choice, tappable anywhere on it: shadcn's Choice Card.
// https://ui.shadcn.com/docs/components/radix/field#choice-card
export function ChoiceCard({
  id,
  title,
  description,
  disabled,
  invalid,
  children,
}: ChoiceCardProps) {
  const titleId = `${id}-title`;
  const descriptionId = `${id}-description`;

  return (
    <FieldLabel htmlFor={id}>
      <Field
        orientation="horizontal"
        data-disabled={disabled || undefined}
        data-invalid={invalid || undefined}
        className="items-center!"
      >
        <FieldContent className="gap-0.5">
          <FieldTitle id={titleId}>{title}</FieldTitle>
          {description && (
            <FieldDescription id={descriptionId}>
              {description}
            </FieldDescription>
          )}
        </FieldContent>
        {children({
          id,
          "aria-labelledby": titleId,
          "aria-describedby": description ? descriptionId : undefined,
        })}
      </Field>
    </FieldLabel>
  );
}
