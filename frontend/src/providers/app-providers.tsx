"use client";

import QueryProvider from "@/providers/query-provider";
import ToastProvider from "@/providers/toast-provider";

export default function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <QueryProvider>
      <ToastProvider>{children}</ToastProvider>
    </QueryProvider>
  );
}

