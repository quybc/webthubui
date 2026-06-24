import type { ProductItem } from "@/features/product/types/product.types";
import ProductCard from "@/components/shared/product-card";

type ProductSliderProps = {
  products: ProductItem[];
};

export default function ProductSlider({ products }: ProductSliderProps) {
  return (
    <div className="flex gap-4 overflow-x-auto pb-2">
      {products.map((product) => (
        <div key={product.id} className="min-w-[230px] max-w-[230px] md:min-w-[260px]">
          <ProductCard product={product} />
        </div>
      ))}
    </div>
  );
}
