"use client";

import { createContext, useContext, useMemo, useState } from "react";
import { CheckCircle2, XCircle, Info } from "lucide-react";
import { cn } from "@/lib/utils";

type ToastTone = "success" | "error" | "info";
type ToastItem = {
  id: number;
  title: string;
  tone: ToastTone;
};

type ToastContextValue = {
  showToast: (title: string, tone?: ToastTone) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

export function ZnsToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const value = useMemo<ToastContextValue>(
    () => ({
      showToast: (title, tone = "info") => {
        const id = Date.now();
        setItems((prev) => [...prev, { id, title, tone }]);
        window.setTimeout(() => {
          setItems((prev) => prev.filter((item) => item.id !== id));
        }, 3200);
      },
    }),
    [],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="fixed right-4 top-4 z-50 flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2">
        {items.map((item) => {
          const Icon = item.tone === "success" ? CheckCircle2 : item.tone === "error" ? XCircle : Info;
          return (
            <div
              key={item.id}
              className={cn(
                "flex items-center gap-2 rounded-lg border bg-white px-3 py-2 text-sm font-semibold shadow-lg",
                item.tone === "success" && "border-emerald-200 text-emerald-700",
                item.tone === "error" && "border-rose-200 text-rose-700",
                item.tone === "info" && "border-slate-200 text-slate-700",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.title}</span>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export const useZnsToast = () => {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useZnsToast must be used inside ZnsToastProvider");
  return context;
};
