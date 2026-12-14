import { COMPANY_NAME, CONTACT_EMAIL } from "@/constants/branding";
import { cn } from "@/lib/utils";

/** One small "FINternship · email" line for the sign-in page and the account page. */
export function CompanyContactLine({ className }: { className?: string }) {
  return (
    <p className={cn("text-xs text-muted-foreground", className)}>
      {COMPANY_NAME} ·{" "}
      <a href={`mailto:${CONTACT_EMAIL}`} className="underline underline-offset-2 hover:text-foreground">
        {CONTACT_EMAIL}
      </a>
    </p>
  );
}
