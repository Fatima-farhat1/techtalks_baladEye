"use client";

import { useActionState, useState } from "react";
import { Icon } from "@/features/reports/components/Icon";
import { loginAction, type LoginState } from "@/features/admin/auth-actions";

const input =
  "h-12 w-full rounded-(--r-sm) border bg-(--surface) pl-10 pr-3 text-[15px] outline-0 focus:border-(--info) focus:shadow-[0_0_0_3px_rgba(29,95,209,.15)]";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginAction, {});
  const [show, setShow] = useState(false);
  const bad = Boolean(state.error);

  return (
    <form action={action} noValidate className="mt-7 grid gap-5">
      {state.error && (
        <p role="alert" className="flex items-start gap-2 rounded-(--r-sm) bg-(--red-soft) px-3 py-2.5 text-[14px] font-medium text-(--red)">
          <Icon name="alert" size={16} className="mt-0.5 shrink-0" />
          {state.error}
        </p>
      )}
      <div>
        <label htmlFor="email" className="text-[14px] font-semibold">
          Email
        </label>
        <div className="relative mt-1.5">
          <Icon name="mail" size={17} className="absolute left-3.5 top-3.5 text-(--muted)" />
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            defaultValue={state.email}
            placeholder="you@example.com"
            aria-invalid={bad}
            className={`${input} ${bad ? "border-(--red)" : "border-(--line)"}`}
          />
        </div>
      </div>
      <div>
        <label htmlFor="password" className="text-[14px] font-semibold">
          Password
        </label>
        <div className="relative mt-1.5">
          <Icon name="lock" size={17} className="absolute left-3.5 top-3.5 text-(--muted)" />
          <input
            id="password"
            name="password"
            type={show ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Enter your password"
            aria-invalid={bad}
            className={`${input} pr-16 ${bad ? "border-(--red)" : "border-(--line)"}`}
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            aria-pressed={show}
            className="absolute right-3 top-3 text-[13.5px] font-semibold text-(--muted) hover:text-(--ink)"
          >
            {show ? "Hide" : "Show"}
          </button>
        </div>
      </div>
      <button
        type="submit"
        disabled={pending}
        className="flex h-12 items-center justify-center gap-2 rounded-(--r-sm) bg-(--brand) text-[16px] font-semibold text-(--on-brand) hover:bg-[#1c3358] disabled:opacity-70"
      >
        {pending && (
          <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" />
        )}
        {pending ? "Logging in…" : "Login"}
      </button>
    </form>
  );
}
