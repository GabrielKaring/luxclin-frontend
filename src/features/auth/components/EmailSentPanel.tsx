import { MailCheck } from "lucide-react";
import { AuthPanelHeader } from "./AuthPanelHeader";

interface EmailSentPanelProps {
  eyebrow: string;
  title: string;
  lead: React.ReactNode;
  noteTitle?: string;
  note: React.ReactNode;
  actions: React.ReactNode;
}

export function SentAddress({ email }: Readonly<{ email: string }>) {
  return (
    <span className="text-body-sm rounded-sm bg-neutral-100 px-2 py-0.5 font-mono break-all text-neutral-800">
      {email}
    </span>
  );
}

export function EmailSentPanel({
  eyebrow,
  title,
  lead,
  noteTitle,
  note,
  actions,
}: Readonly<EmailSentPanelProps>) {
  return (
    <section className="flex flex-col gap-5">
      <div className="flex size-13 items-center justify-center rounded-full bg-primary-50 text-primary-600">
        <MailCheck aria-hidden className="size-6" />
      </div>

      <div>
        <AuthPanelHeader eyebrow={eyebrow} title={title} />
        <output className="mt-2 block space-y-5">
          <p className="text-lead text-pretty text-neutral-600">{lead}</p>
          <p className="text-body-sm rounded-md border border-border bg-white px-4 py-3.5 text-neutral-600">
            {noteTitle && (
              <strong className="block font-semibold text-neutral-800">
                {noteTitle}
                <span className="sr-only">. </span>
              </strong>
            )}
            {note}
          </p>
        </output>
      </div>

      <div className="flex flex-wrap gap-2">{actions}</div>
    </section>
  );
}
