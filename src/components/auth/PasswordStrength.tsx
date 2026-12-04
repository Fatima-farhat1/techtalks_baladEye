import { getPasswordStrength } from "@/lib/validation/auth";
import { cn } from "@/lib/utils";
import { T } from "@/lib/i18n/T";

const colours = ["bg-status-rejected", "bg-status-progress", "bg-status-approved", "bg-status-resolved"];
const textColours = ["text-status-rejected-text", "text-status-progress-text", "text-status-approved-text", "text-status-resolved-text"];

export function PasswordStrength({ password }: { password: string }) {
  const { score, label } = getPasswordStrength(password);
  if (!score) return null;
  return (
    <div className="mt-2 flex items-center gap-3" aria-live="polite">
      <div className="flex flex-1 gap-2" aria-hidden>
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className={cn("h-1 flex-1 rounded-full", i <= score ? colours[score - 1] : "bg-line")} />
        ))}
      </div>
      <span className={cn("text-small font-semibold", textColours[score - 1])}>
        <span className="sr-only"><T>{"Password strength:"}</T> </span>{label}
      </span>
    </div>
  );
}
