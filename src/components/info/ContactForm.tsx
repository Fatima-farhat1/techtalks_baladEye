"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Mail, User } from "lucide-react";
import { Button, ErrorMessage, Input, Notice, Select, Textarea } from "@/components/ui";
import { sendContactMessage } from "@/lib/api/support";
import { CONTACT_TOPICS, contactSchema, type ContactValues } from "@/lib/validation/support";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { T } from "@/lib/i18n/T";

export function ContactForm() {
  const { t } = useLanguage();
  const [sent, setSent] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const { register, handleSubmit, reset, control, formState: { errors, isSubmitting } } = useForm<ContactValues>({
    resolver: zodResolver(contactSchema), defaultValues: { name: "", email: "", topic: "", message: "" },
  });
  const message = useWatch({ control, name: "message" });

  async function onSubmit(values: ContactValues) {
    setServerError(null); setSent(false);
    try { await sendContactMessage(values); setSent(true); reset(); }
    catch (e) { setServerError(e instanceof Error ? e.message : "Please try again."); }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5 rounded-xl border border-line bg-white p-6">
      {sent && <Notice title={t("Message sent")} message="Thank you for getting in touch." />}
      {serverError && <ErrorMessage title={t("We couldn't send your message.")} message={serverError} />}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Input label={t("Your name")} icon={User} autoComplete="name" error={errors.name?.message} {...register("name")} />
        <Input label={t("Email")} type="email" icon={Mail} autoComplete="email" placeholder={t("you@example.com")} error={errors.email?.message} {...register("email")} />
      </div>
      <Select label={t("Topic")} error={errors.topic?.message} {...register("topic")}>
        <option value=""><T>{"Choose a topic"}</T></option>
        {CONTACT_TOPICS.map((topic) => <option key={topic} value={topic}>{t(topic)}</option>)}
      </Select>
      <Textarea label={t("Message")} rows={6} maxLength={1000} counter={{ current: message.length, max: 1000 }} error={errors.message?.message} {...register("message")} />
      <Button type="submit" variant="secondary" size="lg" loading={isSubmitting}>{isSubmitting ? t("Sending…") : t("Send message")}</Button>
    </form>
  );
}
