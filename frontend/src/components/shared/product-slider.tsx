import type { ProductItem } from "@/features/product/types/product.types";
import ProductCard from "@/components/shared/product-card";

type ProductSliderProps = {
  products: ProductItem[];
};

export default function ProductSlider({ products }: ProductSliderProps) {
  return (
    <div className="flex gap-3 sm:gap-4 overflow-x-auto pb-3 snap-x snap-mandatory no-scrollbar">
      {products.map((product) => (
        <div
          key={product.id}
          className="min-w-[155px] max-w-[155px] sm:min-w-[180px] sm:max-w-[180px] md:min-w-[240px] md:max-w-[240px] shrink-0 snap-start"
        >
          <ProductCard product={product} />
        </div>
      ))}
    </div>
  );
}
