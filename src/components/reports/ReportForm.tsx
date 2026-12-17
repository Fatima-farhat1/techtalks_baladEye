"use client";

import { useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Eye, Info, Shield, Upload } from "lucide-react";
import { Button, Card, ErrorMessage, Modal, Textarea } from "@/components/ui";
import { createReport } from "@/lib/api/reports";
import { reportSchema, type ReportValues } from "@/lib/validation/report";
import { cn } from "@/lib/utils";
import type { IssueCategory } from "@/types";
import { CategorySelect } from "./CategorySelect";
import { LocationPicker } from "./LocationPicker";
import { PhotoUpload } from "./PhotoUpload";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { T, Trans, Tx } from "@/lib/i18n/T";

const FIELD_LABEL: Record<string, string> = { category: "Issue category", photo: "Photo", description: "Description", location: "Location" };

function Section({ step, title, subtitle, state, children }: { step: number; title: string; subtitle: string; state: "todo" | "done" | "error"; children: ReactNode }) {
  return (
    <Card>
      <div className="mb-5 flex items-start gap-3">
        <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white", state === "done" ? "bg-status-resolved" : state === "error" ? "bg-status-rejected" : "bg-ink")}>
          {state === "done" ? <Check className="size-4" aria-hidden /> : step}
        </span>
        <div><h2 className="text-h3"><Tx>{title}</Tx></h2><p className="text-small font-normal text-muted"><Tx>{subtitle}</Tx></p></div>
      </div>
      {children}
    </Card>
  );
}

const NEXT_STEPS = [
  { icon: Upload, title: "Submitted → Pending", text: "Only you can see it at this stage." },
  { icon: Shield, title: "Moderator review", text: "Checked for duplicates, spam and a clear photo. Usually within 48 h." },
  { icon: Eye, title: "Approved & public", text: "Appears on the public map. You'll get updates." },
  { icon: Check, title: "Resolved", text: "After a crew fixes it and evidence is approved." },
];

export function ReportForm() {
  const { t } = useLanguage();
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const { control, register, handleSubmit, formState: { errors, isSubmitting, isSubmitted, isDirty } } = useForm<ReportValues>({
    resolver: zodResolver(reportSchema),
    shouldFocusError: false,
    defaultValues: { category: "", photo: null, description: "", location: null },
  });
  const v = useWatch({ control }) as ReportValues;
  const state = (key: keyof ReportValues, filled: boolean) => (errors[key] ? "error" : filled ? "done" : "todo") as "todo" | "done" | "error";
  const errorKeys = Object.keys(errors);

  async function onSubmit(values: ReportValues) {
    setServerError(null);
    try {
      const report = await createReport({
        category: values.category as IssueCategory, description: values.description.trim(),
        latitude: values.location!.lat, longitude: values.location!.lng, address: values.location!.address, photo: values.photo!,
      });
      router.push(`/report/${report.id}/submitted`);
    } catch (e) {
      setServerError(e instanceof Error ? e.message : "Please try again.");
      requestAnimationFrame(() => summaryRef.current?.focus());
    }
  }

  return (
    <div className="container-page py-8">
      <nav aria-label={t("Breadcrumb")} className="text-sm font-normal text-muted">
        <Link href="/dashboard" className="hover:text-ink"><T>{"Dashboard"}</T></Link> › <Link href="/my-reports" className="hover:text-ink"><T>{"My Reports"}</T></Link> › <span className="text-ink"><T>{"New report"}</T></span>
      </nav>
      <h1 className="mt-3 text-h1"><T>{"Report an infrastructure issue"}</T></h1>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <form onSubmit={(event) => handleSubmit(onSubmit, () => requestAnimationFrame(() => summaryRef.current?.focus()))(event)} noValidate className="space-y-6">
          <div ref={summaryRef} tabIndex={-1} className="outline-none" aria-live="polite">
          {isSubmitted && errorKeys.length > 0 && (
            <ErrorMessage
              title={t("Please check the following fields.")}
              message={<ul className="list-disc ps-5">{errorKeys.map((key) => <li key={key}>{t(FIELD_LABEL[key] ?? key)}: <Tx>{errors[key as keyof ReportValues]?.message}</Tx></li>)}</ul>}
            />
          )}
          {serverError && <ErrorMessage title={t("We couldn't submit your report.")} message={serverError} />}
          </div>

          <Section step={1} title={t("What kind of problem is it?")} subtitle={t("Pick the closest category.")} state={state("category", !!v.category)}>
            <Controller control={control} name="category" render={({ field }) => (
              <CategorySelect value={field.value as IssueCategory | ""} onChange={field.onChange} error={errors.category?.message} />
            )} />
          </Section>

          <Section step={2} title={t("Add a photo")} subtitle={t("A clear photo is the main thing moderators check.")} state={state("photo", !!v.photo)}>
            <Controller control={control} name="photo" render={({ field }) => (
              <PhotoUpload value={field.value} onChange={field.onChange} error={errors.photo?.message} />
            )} />
          </Section>

          <Section step={3} title={t("Describe the issue")} subtitle={t("Help the crew find and understand it.")} state={state("description", v.description.trim().length >= 20)}>
            <Textarea
              label={t("Description")} maxLength={500} placeholder={t("Mention lane, landmarks and how long it's been there.")}
              hint={t("Mention lane, landmarks and how long it's been there.")}
              counter={{ current: v.description.length, max: 500 }}
              error={errors.description?.message} {...register("description")}
            />
          </Section>

          <Section step={4} title={t("Where is it?")} subtitle={t("Select the location on the map, then confirm it.")} state={state("location", !!v.location)}>
            <Controller control={control} name="location" render={({ field }) => (
              <LocationPicker value={field.value} onChange={field.onChange} error={errors.location?.message} />
            )} />
          </Section>

          <Card padding="md" className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-small font-normal text-muted"><T>{"Your name isn't shown publicly."}</T></p>
            <div className="flex gap-3">
              <Button variant="outline" onClick={() => (isDirty ? setConfirmDiscard(true) : router.push("/dashboard"))}><T>{"Cancel"}</T></Button>
              <Button type="submit" variant="primary" loading={isSubmitting}>{isSubmitting ? t("Submitting…") : t("Submit Report")}</Button>
            </div>
          </Card>
        </form>

        <aside className="space-y-6">
          <Card>
            <h2 className="text-h3"><T>{"What happens next"}</T></h2>
            <ul className="mt-4 space-y-4">
              {NEXT_STEPS.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex gap-3">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-ink/10"><Icon className="size-3.5" aria-hidden /></span>
                  <div className="text-sm"><p className="font-bold"><Tx>{title}</Tx></p><p className="font-normal text-muted"><Tx>{text}</Tx></p></div>
                </li>
              ))}
            </ul>
          </Card>
          <Card>
            <h2 className="text-h3"><T>{"Tips for a good report"}</T></h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm font-normal text-muted">
              <li><T>{"Take the photo in daylight, from a few steps back"}</T></li>
              <li><T>{"Include something for scale, like a car, curb or shoe"}</T></li>
              <li><T>{"Don't include faces or licence plates"}</T></li>
              <li><T>{"One issue per report"}</T></li>
            </ul>
          </Card>
          <div className="flex gap-3 rounded-xl bg-line/50 p-4 text-small font-normal text-muted">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
            <p><Trans text="BaladEye shares approved reports publicly. It is not an official municipal channel. For emergencies call {a} or {b} (Civil Defense)." parts={{ a: <strong>112</strong>, b: <strong>175</strong> }} /></p>
          </div>
        </aside>
      </div>

      <Modal
        open={confirmDiscard} onClose={() => setConfirmDiscard(false)} size="sm" title={t("Discard this report?")}
        description={t("Your photo, description and pin will be lost. This can't be undone.")}
        footer={<><Button variant="outline" onClick={() => setConfirmDiscard(false)}><T>{"Keep Editing"}</T></Button><Button variant="danger" onClick={() => router.push("/dashboard")}><T>{"Discard"}</T></Button></>}
      />
    </div>
  );
}
