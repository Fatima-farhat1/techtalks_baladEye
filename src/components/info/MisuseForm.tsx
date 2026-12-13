"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Mail } from "lucide-react";
import { Button, ErrorMessage, Input, Notice, Select, Textarea } from "@/components/ui";
import { submitMisuseReport } from "@/lib/api/support";
import { MISUSE_TYPES, misuseSchema, type MisuseValues } from "@/lib/validation/support";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { T } from "@/lib/i18n/T";

export function MisuseForm() {
  const { t } = useLanguage();
  const [sent, setSent] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const { register, handleSubmit, reset, control, formState: { errors, isSubmitting } } = useForm<MisuseValues>({
    resolver: zodResolver(misuseSchema), defaultValues: { type: "", reportCode: "", description: "", email: "" },
  });
  const description = useWatch({ control, name: "description" });

  async function onSubmit(values: MisuseValues) {
    setServerError(null); setSent(false);
    try { await submitMisuseReport(values); setSent(true); reset(); }
    catch (e) { setServerError(e instanceof Error ? e.message : "Please try again."); }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-8 space-y-5 rounded-xl border border-line bg-white p-6">
      {sent && <Notice title={t("Thank you, we received your report")} message="A moderator will review it." />}
      {serverError && <ErrorMessage title={t("We couldn't send your report.")} message={serverError} />}
      <Select label={t("What are you reporting?")} error={errors.type?.message} {...register("type")}>
        <option value=""><T>{"Choose one"}</T></option>
        {MISUSE_TYPES.map((type) => <option key={type} value={type}>{t(type)}</option>)}
      </Select>
      <Input label={t("Report ID (optional)")} placeholder={t("e.g. BE-1482")} error={errors.reportCode?.message} {...register("reportCode")} />
      <Textarea label={t("What happened?")} rows={6} maxLength={1000} counter={{ current: description.length, max: 1000 }} error={errors.description?.message} {...register("description")} />
      <Input label={t("Your email (optional)")} type="email" icon={Mail} placeholder={t("So we can follow up")} error={errors.email?.message} {...register("email")} />
      <Button type="submit" variant="secondary" size="lg" loading={isSubmitting}>{isSubmitting ? t("Sending…") : t("Send report")}</Button>
    </form>
  );
}
