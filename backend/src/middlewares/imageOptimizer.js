const sharp = require("sharp");
const fs = require("fs").promises;
const path = require("path");

const optimizeImage = (options = {}) => {
  const maxWidth = options.maxWidth || 800;
  const quality = options.quality || 80;

  return async (req, res, next) => {
    // Nếu không có file nào được tải lên, chuyển qua middleware tiếp theo
    if (!req.file && (!req.files || req.files.length === 0)) {
      return next();
    }

    try {
      const processFile = async (file) => {
        // Chỉ xử lý các định dạng ảnh phổ biến, bỏ qua video hoặc file khác
        const allowedMimeTypes = ["image/jpeg", "image/png", "image/webp"];
        if (!allowedMimeTypes.includes(file.mimetype)) {
          return file;
        }

        const originalPath = file.path;
        const ext = path.extname(originalPath);
        const dirname = path.dirname(originalPath);
        
        // Tạo tên file mới có đuôi .webp
        const newFilename = `${path.basename(originalPath, ext)}_${maxWidth}.webp`;
        const newPath = path.join(dirname, newFilename);

        // Tiến hành resize chiều rộng và nén chất lượng ảnh sang định dạng WebP
        await sharp(originalPath)
          .resize({
            width: maxWidth,
            height: null, // tự động tính toán chiều cao theo tỉ lệ
            withoutEnlargement: true, // không phóng to nếu ảnh gốc nhỏ hơn maxWidth
          })
          .webp({ quality })
          .toFile(newPath);

        // Xóa file ảnh gốc không nén để tiết kiệm đĩa cứng
        try {
          await fs.unlink(originalPath);
        } catch (unlinkErr) {
          console.warn("Could not delete original file:", originalPath, unlinkErr.message);
        }

        // Cập nhật lại thông tin file mới nén để các controller phía sau sử dụng
        file.path = newPath;
        file.filename = newFilename;
        file.destination = dirname;
        file.mimetype = "image/webp";
        
        // Cập nhật lại dung lượng file sau khi nén
        const stats = await fs.stat(newPath);
        file.size = stats.size;

        return file;
      };

      // Xử lý upload đơn lẻ (upload.single)
      if (req.file) {
        req.file = await processFile(req.file);
      }

      // Xử lý upload nhiều file (upload.array)
      if (req.files && Array.isArray(req.files)) {
        req.files = await Promise.all(req.files.map(processFile));
      }

      next();
    } catch (error) {
      console.error("Image optimization error:", error);
      next(); // Vẫn tiếp tục chạy để tránh gián đoạn flow của user nếu có lỗi nén
    }
  };
};

module.exports = optimizeImage;
