type ProductPricingInput = {
  price_retail?: number;
  price_wholesale?: number;
  price?: number;
  is_flash_sale?: boolean;
  flash_sale_percent?: number | null;
  apply_for_wholesale?: boolean;
  apply_for_retail?: boolean;
};

type ResolveProductPriceParams = {
  product: ProductPricingInput;
  role?: string;
  wholesaleApproved?: boolean;
};

const toSafeNumber = (value: unknown, fallback: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export const resolveProductPrice = ({
  product,
  role = "",
  wholesaleApproved = false,
}: ResolveProductPriceParams) => {
  const normalizedRole = String(role || "").toLowerCase();
  const retailPrice = toSafeNumber(product.price_retail, toSafeNumber(product.price, 0));
  const wholesalePrice = toSafeNumber(product.price_wholesale, retailPrice);
  const useWholesalePrice = normalizedRole === "wholesale_customer" && wholesaleApproved;
  const basePrice = useWholesalePrice ? wholesalePrice : retailPrice;

  const isFlashSale = Boolean(product.is_flash_sale);
  const percent = Math.max(0, Math.min(100, toSafeNumber(product.flash_sale_percent, 0)));
  const targetMatched = useWholesalePrice 
    ? (product.apply_for_wholesale !== false)
    : (product.apply_for_retail !== false);

  const finalPrice =
    isFlashSale && percent > 0 && targetMatched ? Number((basePrice * (1 - percent / 100)).toFixed(0)) : basePrice;

  return {
    basePrice,
    finalPrice,
    flashSalePercent: isFlashSale && targetMatched ? percent : 0,
    isFlashSaleApplied: Boolean(isFlashSale && percent > 0 && targetMatched),
    useWholesalePrice,
  };
};
