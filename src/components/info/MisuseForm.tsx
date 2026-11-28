"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Mail } from "lucide-react";
import { Button, ErrorMessage, Input, Notice, Select, Textarea } from "@/components/ui";
import { submitMisuseReport } from "@/lib/api/support";
import { misuseSchema, type MisuseValues } from "@/lib/validation/support";

const TYPES = [
  "A report is a duplicate or spam",
  "A report has a fake or wrong location",
  "A photo shows faces, licence plates or private information",
  "Abusive or offensive content",
  "Someone is misusing an account",
  "Other",
];

export function MisuseForm() {
  const [sent, setSent] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const { register, handleSubmit, reset, watch, formState: { errors, isSubmitting } } = useForm<MisuseValues>({
    resolver: zodResolver(misuseSchema), defaultValues: { type: "", reportCode: "", description: "", email: "" },
  });
  const description = watch("description");

  async function onSubmit(values: MisuseValues) {
    setServerError(null); setSent(false);
    try { await submitMisuseReport(values); setSent(true); reset(); }
    catch (e) { setServerError(e instanceof Error ? e.message : "Please try again."); }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-8 space-y-5 rounded-xl border border-line bg-white p-6">
      {sent && <Notice title="Thank you, we received your report" message="A moderator will review it." />}
      {serverError && <ErrorMessage title="We couldn't send your report." message={serverError} />}
      <Select label="What are you reporting?" error={errors.type?.message} {...register("type")}>
        <option value="">Choose one</option>
        {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
      </Select>
      <Input label="Report ID (optional)" placeholder="e.g. BE-1482" error={errors.reportCode?.message} {...register("reportCode")} />
      <Textarea label="What happened?" rows={6} maxLength={1000} counter={{ current: description.length, max: 1000 }} error={errors.description?.message} {...register("description")} />
      <Input label="Your email (optional)" type="email" icon={Mail} placeholder="So we can follow up" error={errors.email?.message} {...register("email")} />
      <Button type="submit" variant="secondary" size="lg" loading={isSubmitting}>{isSubmitting ? "Sending…" : "Send report"}</Button>
    </form>
  );
}
