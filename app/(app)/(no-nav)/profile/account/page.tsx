import type { Metadata } from "next";
import { Trash2 } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { PageHeader } from "@/components/page-header";
import { DeleteAccountForm } from "./_components/delete-account-form";

export const metadata: Metadata = {
  title: "Delete Account",
};

export default function DeleteAccountPage() {
  return (
    <div className="mx-auto max-w-lg">
      <PageHeader
        title="Delete Account"
        description="This is permanent and can't be undone."
      />
      <div className="flex flex-col gap-4 px-4 pb-8">
        {/* Consequence list */}
        <Alert
          variant="destructive"
          className="border-destructive/20 bg-destructive/5 rounded-2xl"
        >
          <Trash2 />
          <AlertTitle>What will be deleted:</AlertTitle>
          <AlertDescription>
            <ul className="text-muted-foreground marker:text-destructive list-inside list-disc">
              {[
                "Event registrations",
                "Church and series follows",
                "Notification preferences",
                "Your profile and account",
              ].map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <p className="text-muted-foreground text-xs">
              Events and series you created will remain but will no longer be
              linked to you.
            </p>
          </AlertDescription>
        </Alert>

        {/* Inline confirmation form */}
        <DeleteAccountForm />
      </div>
    </div>
  );
}
