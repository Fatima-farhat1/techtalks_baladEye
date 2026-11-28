import { EmptyState } from "@/components/ui";
import { ShieldCheck } from "lucide-react";

export default function AdminPage() {
  return (
    <div className="container-page py-10">
      <EmptyState icon={ShieldCheck} title="Admin area" description="The moderator dashboard is outside this task list. This layout is ready for it." />
    </div>
  );
}
