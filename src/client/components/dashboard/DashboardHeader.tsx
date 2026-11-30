"use client";

import { signOut, useSession } from "next-auth/react";
import { ResetDemoDataButton } from "@/client/components/dashboard/ResetDemoDataButton";
import { ThemeToggle } from "@/client/components/dashboard/ThemeToggle";
import { WidgetPicker, type WidgetPickerProps } from "@/client/components/dashboard/WidgetPicker";
import { Button } from "@/client/components/ui/Button";

const STORE = process.env.NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN ?? "Shopify demo store";

export function DashboardHeader(pickerProps: WidgetPickerProps) {
  const { data: session } = useSession();
  const userName = session?.user?.name ?? session?.user?.email ?? "…";

  return (
    <div className="mb-6 flex items-center justify-between border-b border-neutral-200 pb-4">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-neutral-900 text-sm font-medium text-white">
          {userName.slice(0, 2).toUpperCase()}
        </div>
        <div>
          <p className="text-sm font-medium text-neutral-900">{userName}</p>
          <p className="text-xs text-neutral-500">Store: {STORE}</p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <WidgetPicker {...pickerProps} />
        <ThemeToggle />
        <ResetDemoDataButton />
        <Button variant="ghost" onClick={() => signOut({ callbackUrl: "/login" })}>
          Log out
        </Button>
      </div>
    </div>
  );
}
