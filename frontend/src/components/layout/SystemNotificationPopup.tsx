"use client";

import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { getPublicSystemSettings } from "@/features/admin/api/admin.api";
import { X, Bell } from "lucide-react";

export default function SystemNotificationPopup() {
  const [isOpen, setIsOpen] = useState(false);

  const { data: settings } = useQuery({
    queryKey: ["public-system-settings"],
    queryFn: getPublicSystemSettings,
    staleTime: 10 * 60 * 1000, // Cache for 10 minutes
  });

  useEffect(() => {
    if (settings && settings.NOTIFICATION_ENABLED === "true") {
      setIsOpen(true);
    }
  }, [settings]);

  const handleClose = () => {
    setIsOpen(false);
  };

  if (!isOpen || !settings || !settings.NOTIFICATION_CONTENT) return null;

  const content = settings.NOTIFICATION_CONTENT;
  const isHTML = /<[a-z][\s\S]*>/i.test(content);

  return (
    <div
      onClick={handleClose}
      className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-xs transition-all duration-300 animate-in fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-100 p-6 flex flex-col items-center text-center animate-in fade-in zoom-in-95 duration-300"
      >
        {/* Close Button X */}
        <button
          onClick={handleClose}
          className="absolute top-3 right-3 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full p-1.5 transition-all"
          aria-label="Đóng thông báo"
        >
          <X className="h-4.5 w-4.5" />
        </button>

        {/* Alarm Bell Badge */}
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 mb-4 animate-bounce">
          <Bell className="h-6 w-6" />
        </div>

        {/* Title */}
        <h3 className="text-lg font-bold text-slate-900 mb-2">Thông Báo Hệ Thống</h3>

        {/* Content */}
        {isHTML ? (
          <div
            className="text-sm text-neutral-600 leading-relaxed max-h-60 overflow-y-auto w-full mb-5 text-left border-y border-slate-50 py-3"
            dangerouslySetInnerHTML={{ __html: content }}
          />
        ) : (
          <p className="text-sm text-neutral-600 leading-relaxed max-h-60 overflow-y-auto w-full mb-5 whitespace-pre-line border-y border-slate-50 py-3">
            {content}
          </p>
        )}

        {/* Bottom Close Button */}
        <button
          onClick={handleClose}
          className="w-full rounded-full bg-[#12372d] hover:bg-[#1f6a52] py-2.5 text-sm font-semibold text-white shadow-md transition-all"
        >
          Tôi đã hiểu & Đóng
        </button>
      </div>
    </div>
  );
}
