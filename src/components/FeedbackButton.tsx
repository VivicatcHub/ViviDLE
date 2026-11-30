import { useTranslation } from "react-i18next";
import { Bug, MessageSquarePlus, MessageCircle, UserPlus } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { FEEDBACK_KINDS, feedbackUrl, type FeedbackKind } from "@/lib/feedback";

const ICONS: Record<FeedbackKind, React.ElementType> = {
  character: UserPlus,
  error: Bug,
  other: MessageCircle,
};

/** The header's feedback button: three ways in, each a link out. */
export function FeedbackButton({ universe }: { universe?: string }) {
  const { t } = useTranslation();
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t("feedback.title")}>
          <MessageSquarePlus className="size-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{t("feedback.title")}</DialogTitle>
        </DialogHeader>
        <ul className="flex flex-col gap-2">
          {FEEDBACK_KINDS.map((kind) => {
            const Icon = ICONS[kind];
            return (
              <li key={kind}>
                <a
                  href={feedbackUrl(kind, { universe })}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:bg-accent focus-visible:ring-ring/50 flex items-center gap-3 rounded-lg border p-3 text-sm font-medium transition-colors focus-visible:ring-[3px] focus-visible:outline-none"
                >
                  <Icon className="text-primary size-4 shrink-0" />
                  {t(`feedback.${kind}`)}
                </a>
              </li>
            );
          })}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
