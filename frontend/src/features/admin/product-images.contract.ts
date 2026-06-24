export const MAX_PRODUCT_IMAGES = 5;

export type LimitedImageSelection<T> = {
  files: T[];
  warning: string;
};

export const limitProductImageSelection = <T>(
  currentFiles: T[],
  incomingFiles: T[],
  maxImages = MAX_PRODUCT_IMAGES,
): LimitedImageSelection<T> => {
  if (!incomingFiles.length) {
    return { files: currentFiles, warning: "" };
  }

  if (currentFiles.length >= maxImages) {
    return {
      files: currentFiles.slice(0, maxImages),
      warning: `Tối đa ${maxImages} ảnh cho mỗi sản phẩm.`,
    };
  }

  const availableSlots = maxImages - currentFiles.length;
  const acceptedIncoming = incomingFiles.slice(0, availableSlots);
  const hasExceededLimit = incomingFiles.length > acceptedIncoming.length;

  return {
    files: [...currentFiles, ...acceptedIncoming],
    warning: hasExceededLimit ? `Đã vượt quá ${maxImages} ảnh, hệ thống chỉ lấy ${maxImages} ảnh đầu tiên.` : "",
  };
};
