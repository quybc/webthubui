"use client";

import React, { useState } from "react";
import WholesaleRegisterForm from "@/features/wholesale/components/wholesale-register-form";
import WholesaleStatusTracker from "@/features/wholesale/components/wholesale-status-tracker";
import { Building, Search } from "lucide-react";

export default function WholesaleRegisterPageClient() {
  const [activeTab, setActiveTab] = useState<"register" | "track">("register");

  return (
    <div className="space-y-6">
      {/* Tab Selectors */}
      <div className="flex max-w-md mx-auto bg-slate-100 p-1.5 rounded-2xl border border-slate-200">
        <button
          onClick={() => setActiveTab("register")}
          className={`flex-1 py-3 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
            activeTab === "register"
              ? "bg-[#12372d] text-white shadow"
              : "text-slate-500 hover:text-slate-800"
          }`}
        >
          <Building className="h-4 w-4" />
          Đăng ký Đại lý
        </button>
        <button
          onClick={() => setActiveTab("track")}
          className={`flex-1 py-3 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
            activeTab === "track"
              ? "bg-[#12372d] text-white shadow"
              : "text-slate-500 hover:text-slate-800"
          }`}
        >
          <Search className="h-4 w-4" />
          Tra cứu tiến trình
        </button>
      </div>

      {/* Render Active Tab */}
      <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
        {activeTab === "register" ? (
          <WholesaleRegisterForm />
        ) : (
          <WholesaleStatusTracker />
        )}
      </div>
    </div>
  );
}
