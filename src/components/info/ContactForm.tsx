"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Mail, User } from "lucide-react";
import { Button, ErrorMessage, Input, Notice, Select, Textarea } from "@/components/ui";
import { sendContactMessage } from "@/lib/api/support";
import { contactSchema, type ContactValues } from "@/lib/validation/support";

const TOPICS = ["General question", "Technical problem or bug", "Feedback or suggestion", "Partnership", "Other"];

export function ContactForm() {
  const [sent, setSent] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const { register, handleSubmit, reset, watch, formState: { errors, isSubmitting } } = useForm<ContactValues>({
    resolver: zodResolver(contactSchema), defaultValues: { name: "", email: "", topic: "", message: "" },
  });
  const message = watch("message");

  async function onSubmit(values: ContactValues) {
    setServerError(null); setSent(false);
    try { await sendContactMessage(values); setSent(true); reset(); }
    catch (e) { setServerError(e instanceof Error ? e.message : "Please try again."); }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5 rounded-xl border border-line bg-white p-6">
      {sent && <Notice title="Message sent" message="Thank you for getting in touch." />}
      {serverError && <ErrorMessage title="We couldn't send your message." message={serverError} />}
      <div className="grid gap-5 sm:grid-cols-2">
        <Input label="Your name" icon={User} autoComplete="name" error={errors.name?.message} {...register("name")} />
        <Input label="Email" type="email" icon={Mail} autoComplete="email" placeholder="you@example.com" error={errors.email?.message} {...register("email")} />
      </div>
      <Select label="Topic" error={errors.topic?.message} {...register("topic")}>
        <option value="">Choose a topic</option>
        {TOPICS.map((t) => <option key={t} value={t}>{t}</option>)}
      </Select>
      <Textarea label="Message" rows={6} maxLength={1000} counter={{ current: message.length, max: 1000 }} error={errors.message?.message} {...register("message")} />
      <Button type="submit" variant="secondary" size="lg" loading={isSubmitting}>{isSubmitting ? "Sending…" : "Send message"}</Button>
    </form>
  );
}
