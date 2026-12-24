// app/(app)/events/create/_components/steps/library-drawer.tsx
"use client";

import { useState } from "react";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerClose,
  DrawerFooter,
} from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import {
  TYPE_LABELS,
  type LibraryItem,
} from "@/domains/events/questions/validations";

interface LibraryDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: LibraryItem[];
  onSelect: (item: LibraryItem) => void;
}

export function LibraryDrawer({
  open,
  onOpenChange,
  items,
  onSelect,
}: LibraryDrawerProps) {
  const [search, setSearch] = useState("");

  const filtered = items.filter((item) =>
    item.label.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Drawer open={open} onOpenChange={onOpenChange} direction="bottom">
      <DrawerContent aria-describedby={undefined}>
        <DrawerHeader>
          <DrawerTitle>Pick from library</DrawerTitle>
        </DrawerHeader>

        <div className="px-4 pb-1">
          <Input
            placeholder="Search questions..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <DrawerBody>
          {filtered.length === 0 ? (
            <EmptyState
              title={
                items.length === 0 ? "No saved questions yet" : "No matches"
              }
              description={
                items.length === 0
                  ? "Questions you add to an event are saved here."
                  : "Try another word."
              }
            />
          ) : (
            <ItemGroup spacing="sm">
              {filtered.map((item) => (
                <div key={item.id} role="listitem">
                  <Item
                    variant="outline"
                    size="sm"
                    className="w-full flex-nowrap text-left"
                    asChild
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(item);
                        onOpenChange(false);
                      }}
                    >
                      <ItemContent>
                        <ItemTitle className="line-clamp-2">
                          {item.label}
                        </ItemTitle>
                      </ItemContent>
                      <ItemActions>
                        <Badge variant="secondary">
                          {TYPE_LABELS[item.type]}
                        </Badge>
                      </ItemActions>
                    </button>
                  </Item>
                </div>
              ))}
            </ItemGroup>
          )}
        </DrawerBody>

        <DrawerFooter>
          <DrawerClose asChild>
            <Button variant="outline" className="w-full">
              Cancel
            </Button>
          </DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
