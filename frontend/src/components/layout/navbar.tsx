"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getCategoryTree } from "@/features/category/api/category.api";
import { categories as mockCategories } from "@/lib/mock-data";

export default function Navbar() {
  const [categories, setCategories] = useState<any[]>([]);

  useEffect(() => {
    const load = async () => {
      let cats: any[] = await getCategoryTree();
      if (!cats || cats.length === 0) {
        cats = mockCategories.map((name, index) => ({
          id: index + 1,
          name,
          slug: name.toLowerCase().replaceAll(" ", "-"),
        }));
      }
      setCategories(cats);
    };
    load();
  }, []);

  const items = [
    { href: "/", label: "Trang chủ" },
    ...categories.map((cat) => ({
      href: `/category/${cat.slug}`,
      label: cat.name,
    })),
    { href: "/flash-sale", label: "Flash Sale" },
  ];

  return (
    <nav className="hidden border-t border-border bg-white lg:block">
      <div className="container-shop flex items-center gap-6 py-3">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="relative text-sm font-medium text-foreground transition-colors hover:text-primary"
          >
            {item.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
