"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { categories } from "@/lib/mock-data";

type CategoryTreeItem = {
  id: number;
  name: string;
  slug: string;
};

type MenuItem = {
  key: string;
  label: string;
  slug: string;
};

export default function CategoryMenu() {
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);

  useEffect(() => {
    const fetchParentCategories = async () => {
      try {
        const baseUrl = (
          process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000"
        ).replace(/\/+$/, "");
        const response = await fetch(`${baseUrl}/api/categories/tree`, {
          cache: "no-store",
        });
        if (!response.ok) throw new Error("fetch failed");
        const payload = (await response.json()) as {
          success?: boolean;
          data?: Array<{ id?: number; name?: string; slug?: string }>;
        };
        const raw = Array.isArray(payload?.data) ? payload.data : [];
        const items: CategoryTreeItem[] = raw
          .map((item) => ({
            id: Number(item.id || 0),
            name: String(item.name || "").trim(),
            slug: String(item.slug || "").trim(),
          }))
          .filter((item) => item.id > 0 && item.name && item.slug);

        if (items.length > 0) {
          setMenuItems(
            items.map((item) => ({
              key: String(item.id),
              label: item.name,
              slug: item.slug,
            }))
          );
        } else {
          setMenuItems(
            categories.map((category) => ({
              key: category,
              label: category,
              slug: category.toLowerCase().replaceAll(" ", "-"),
            }))
          );
        }
      } catch {
        setMenuItems(
          categories.map((category) => ({
            key: category,
            label: category,
            slug: category.toLowerCase().replaceAll(" ", "-"),
          }))
        );
      }
    };

    fetchParentCategories();
  }, []);

  return (
    <div className="overflow-x-auto">
      <div className="container-shop flex min-w-max items-center gap-3 py-4">
        {menuItems.map((category) => (
          <Link
            key={category.key}
            href={`/category/${encodeURIComponent(category.slug)}`}
            className="rounded-full bg-accent px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-primary hover:text-white"
          >
            {category.label}
          </Link>
        ))}
      </div>
    </div>
  );
}
