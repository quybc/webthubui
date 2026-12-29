import type { ProductItem } from "@/features/product/types/product.types";
import ProductCard from "@/components/shared/product-card";

type ProductSliderProps = {
  products: ProductItem[];
};

export default function ProductSlider({ products }: ProductSliderProps) {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:gap-3 md:flex md:gap-4 md:overflow-x-auto md:pb-3 md:snap-x md:snap-mandatory no-scrollbar">
      {products.map((product) => (
        <div
          key={product.id}
          className="min-w-0 md:min-w-[230px] md:max-w-[230px] md:shrink-0 md:snap-start"
        >
          <ProductCard product={product} />
        </div>
      ))}
    </div>
  );
}
