import type { ProductItem } from "@/features/product/types/product.types";
import ProductCard from "@/components/shared/product-card";

type ProductGridProps = {
  products: ProductItem[];
};

export default function ProductGrid({ products }: ProductGridProps) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-3">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
