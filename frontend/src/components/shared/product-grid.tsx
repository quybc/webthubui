import type { ProductItem } from "@/features/product/types/product.types";
import ProductCard from "@/components/shared/product-card";

type ProductGridProps = {
  products: ProductItem[];
  layout?: "grid" | "responsive";
};

export default function ProductGrid({ products, layout = "grid" }: ProductGridProps) {
  if (layout === "responsive") {
    return (
      <div className="flex gap-2.5 overflow-x-auto pb-2 snap-x snap-mandatory no-scrollbar md:grid md:grid-cols-3 lg:grid-cols-4 md:overflow-x-visible md:pb-0 md:gap-4">
        {products.map((product) => (
          <div
            key={product.id}
            className="w-[164px] min-w-[164px] shrink-0 snap-start md:w-auto md:min-w-0 md:shrink md:snap-align-none"
          >
            <ProductCard product={product} />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-3 lg:grid-cols-4 md:gap-4">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
