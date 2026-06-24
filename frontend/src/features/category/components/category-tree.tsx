"use client";

import type { Category } from "../types/category.types";

export default function CategoryTree({ data }: { data: Category[] }) {
  return (
    <ul className="space-y-2">
      {data.map((cat) => (
        <li key={cat.id}>
          <div className="font-medium">{cat.name}</div>
          {cat.children?.length ? (
            <div className="pl-4">
              <CategoryTree data={cat.children} />
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

