"use client";

import { useState } from "react";
import PromotionList from "./promotion-list";
import PromotionForm from "./promotion-form";
import PromotionKpiDashboard from "./promotion-kpi-dashboard";
import PromotionAnalytics from "./promotion-analytics";
import type { Promotion } from "../types/promotion.types";
import { Layers, BarChart2 } from "lucide-react";

export default function PromotionManagement() {
  // Page state: list campaigns or editor form
  const [view, setView] = useState<"list" | "form">("list");
  const [editingPromotion, setEditingPromotion] = useState<Promotion | null>(null);

  // Dashboard Tab state: structure (list) vs analytics (reporting)
  const [activeTab, setActiveTab] = useState<"campaigns" | "analytics">("campaigns");

  const handleCreate = () => {
    setEditingPromotion(null);
    setView("form");
  };

  const handleEdit = (promo: Promotion) => {
    setEditingPromotion(promo);
    setView("form");
  };

  const handleSuccess = () => {
    setView("list");
    setEditingPromotion(null);
  };

  return (
    <div className="space-y-6">
      
      {/* HEADER SECTION */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-3">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-800">Cấu hình & Quản lý Khuyến Mãi</h2>
          <p className="text-xs text-slate-400 mt-1">
            Thiết lập mã giảm giá, chương trình Flash Sale, miễn phí vận chuyển, combo deal sốc và quà tặng khách hàng.
          </p>
        </div>

        {/* TAB CONTROLS (Only show when in list view) */}
        {view === "list" && (
          <div className="flex gap-2 bg-slate-50 p-1 rounded-xl border border-slate-100">
            <button
              onClick={() => setActiveTab("campaigns")}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-all ${
                activeTab === "campaigns"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              Chiến dịch khuyến mãi
            </button>
            <button
              onClick={() => setActiveTab("analytics")}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-all ${
                activeTab === "analytics"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <BarChart2 className="h-3.5 w-3.5" />
              Báo cáo hiệu năng
            </button>
          </div>
        )}
      </div>

      {/* KPI DASHBOARD (Only show in Campaigns tab and list view) */}
      {view === "list" && activeTab === "campaigns" && (
        <section className="space-y-3">
          <PromotionKpiDashboard />
        </section>
      )}

      {/* MAIN CONTENT BODY */}
      <article className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
        {view === "form" ? (
          <PromotionForm
            promotion={editingPromotion}
            onSuccess={handleSuccess}
            onCancel={() => setView("list")}
          />
        ) : activeTab === "campaigns" ? (
          <PromotionList onEdit={handleEdit} onCreate={handleCreate} />
        ) : (
          <PromotionAnalytics />
        )}
      </article>
      
    </div>
  );
}
