"use client";

import { useState } from "react";
import PromotionList from "@/features/promotion/components/promotion-list";
import PromotionForm from "@/features/promotion/components/promotion-form";
import type { Promotion } from "@/features/promotion/types/promotion.types";

export default function AdminPromotionsPage() {
  const [view, setView] = useState<"list" | "form">("list");
  const [editingPromotion, setEditingPromotion] = useState<Promotion | null>(null);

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
    <main className="container mx-auto p-6 space-y-6">
      <h1 className="text-2xl font-bold text-foreground">Quản lý Khuyến mãi</h1>

      {view === "list" ? (
        <PromotionList onEdit={handleEdit} onCreate={handleCreate} />
      ) : (
        <PromotionForm
          promotion={editingPromotion}
          onSuccess={handleSuccess}
          onCancel={() => setView("list")}
        />
      )}
    </main>
  );
}
