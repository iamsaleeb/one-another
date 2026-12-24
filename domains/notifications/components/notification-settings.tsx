"use client";

import { useOptimistic, useTransition } from "react";
import { Card } from "@/components/ui/card";
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import type { NotificationType } from "@prisma/client";
import {
  NOTIFICATION_GROUPS,
  type NotificationTypeInfo,
} from "../registry/define";
import {
  updateNotificationPreferenceAction,
  type NotificationPreferenceMap,
} from "../actions/notifications";

interface Props {
  // From the registry, which only the server can read.
  types: NotificationTypeInfo[];
  preferences: NotificationPreferenceMap;
}

export function NotificationSettings({ types, preferences }: Props) {
  const [, startTransition] = useTransition();
  const [optimisticPrefs, updateOptimistic] = useOptimistic(
    preferences,
    (
      state,
      update: {
        type: NotificationType;
        enabled: boolean;
        config?: Record<string, unknown>;
      }
    ) => ({
      ...state,
      [update.type]: {
        ...state[update.type],
        enabled: update.enabled,
        ...(update.config !== undefined ? { config: update.config } : {}),
      },
    })
  );

  function handleToggle(type: NotificationType, enabled: boolean) {
    startTransition(async () => {
      const currentConfig = optimisticPrefs[type].config;
      updateOptimistic({
        type,
        enabled,
        config: currentConfig as Record<string, unknown> | undefined,
      });
      await updateNotificationPreferenceAction(
        type,
        enabled,
        currentConfig as Record<string, unknown> | undefined
      );
    });
  }

  function handleConfigChange(
    type: NotificationType,
    key: string,
    value: number
  ) {
    startTransition(async () => {
      const newConfig = {
        ...(optimisticPrefs[type].config as Record<string, unknown>),
        [key]: value,
      };
      updateOptimistic({
        type,
        enabled: optimisticPrefs[type].enabled,
        config: newConfig,
      });
      await updateNotificationPreferenceAction(
        type,
        optimisticPrefs[type].enabled,
        newConfig
      );
    });
  }

  function renderType(typeDef: NotificationTypeInfo) {
    const key = typeDef.type;
    const pref = optimisticPrefs[key];
    const typeConfig = typeDef.preferenceConfig;

    return (
      <Collapsible key={key} open={pref.enabled} asChild>
        <div>
          <Field orientation="horizontal" className="items-start px-4 py-3">
            <FieldContent className="gap-0.5">
              <FieldLabel htmlFor={`notify-${key}`}>{typeDef.label}</FieldLabel>
              <FieldDescription className="text-xs leading-snug">
                {typeDef.description}
              </FieldDescription>
            </FieldContent>
            <Switch
              id={`notify-${key}`}
              checked={pref.enabled}
              onCheckedChange={(enabled) => handleToggle(key, enabled)}
              className="mt-0.5"
            />
          </Field>

          {typeConfig && (
            <CollapsibleContent>
              <Separator />
              <Field
                orientation="horizontal"
                className="justify-between px-4 py-3"
              >
                <FieldLabel
                  htmlFor={`notify-${key}-hours`}
                  className="text-muted-foreground text-xs font-normal"
                >
                  {typeConfig.hoursBeforeEvent.label}
                </FieldLabel>
                <NativeSelect
                  id={`notify-${key}-hours`}
                  size="sm"
                  value={
                    (pref.config as { hoursBeforeEvent: number } | undefined)
                      ?.hoursBeforeEvent ?? typeConfig.hoursBeforeEvent.default
                  }
                  onChange={(e) =>
                    handleConfigChange(
                      key,
                      "hoursBeforeEvent",
                      Number(e.target.value)
                    )
                  }
                >
                  {typeConfig.hoursBeforeEvent.options.map((hours) => (
                    <NativeSelectOption key={hours} value={hours}>
                      {typeConfig.hoursBeforeEvent.optionLabels[hours]}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </Field>
            </CollapsibleContent>
          )}
        </div>
      </Collapsible>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {NOTIFICATION_GROUPS.map((group) => {
        const inGroup = types.filter((t) => t.group === group.key);
        if (inGroup.length === 0) return null;

        return (
          <FieldSet key={group.key} className="gap-0">
            <FieldLegend variant="overline" className="px-1">
              {group.label}
            </FieldLegend>
            <Card size="flush" className="divide-y">
              {inGroup.map(renderType)}
            </Card>
          </FieldSet>
        );
      })}
    </div>
  );
}
