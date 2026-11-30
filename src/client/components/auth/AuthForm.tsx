"use client";

import { useState, type FormEvent } from "react";
import { useAsyncAction } from "@/client/hooks/useAsyncAction";

export interface Account {
  name: string;
  email: string;
  password: string;
}

interface AuthFormProps {
  withName?: boolean;
  submitLabel: string;
  workingLabel: string;
  onSubmit: (account: Account) => Promise<void>;
}

const FIELDS = [
  { name: "name", type: "text", placeholder: "Name (optional)", required: false },
  { name: "email", type: "email", placeholder: "Email", required: true },
  { name: "password", type: "password", placeholder: "Password", required: true },
] as const;

export function AuthForm({ withName = false, submitLabel, workingLabel, onSubmit }: AuthFormProps) {
  const [account, setAccount] = useState<Account>({ name: "", email: "", password: "" });
  const { isWorking, error, run } = useAsyncAction();
  const fields = FIELDS.filter(({ name }) => withName || name !== "name");

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void run(() => onSubmit(account), { showDone: false });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      {fields.map(({ name, ...field }) => (
        <input
          key={name}
          {...field}
          value={account[name]}
          onChange={(event) => setAccount((current) => ({ ...current, [name]: event.target.value }))}
          className="rounded-md border border-neutral-300 px-3 py-2 text-sm"
        />
      ))}

      {error && <p className="text-xs text-red-600">{error}</p>}

      <button
        type="submit"
        disabled={isWorking}
        className="rounded-md bg-neutral-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        {isWorking ? workingLabel : submitLabel}
      </button>
    </form>
  );
}
