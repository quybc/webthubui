const bannerRepository = require("../repositories/banner.repository");
const AppError = require("../utils/appError");

const MAX_BANNERS = 5;

const toBannerResponse = (banner) => ({
  id: banner.id,
  title: banner.title || "",
  subtitle: banner.subtitle || "",
  cta_text: banner.cta_text || "",
  cta_link: banner.cta_link || "",
  image_url: banner.image_url,
  order_index: Number(banner.order_index || 0),
  is_active: Boolean(banner.is_active),
  created_at: banner.createdAt,
});

const listPublicBanners = async () => {
  const rows = await bannerRepository.listPublic();
  return rows.map(toBannerResponse);
};

const listAdminBanners = async () => {
  const rows = await bannerRepository.listAll();
  return rows.map(toBannerResponse);
};


const createBannersFromFiles = async ({ files, uploadDir }) => {
  if (!Array.isArray(files) || !files.length) {
    throw new AppError("Vui lòng chọn ít nhất 1 tệp banner", 400);
  }
  const activeCount = await bannerRepository.countActive();
  if (activeCount + files.length > MAX_BANNERS) {
    throw new AppError(`Tối đa ${MAX_BANNERS} banner đang hoạt động`, 400);
  }

  const rows = files.map((file, index) => ({
    title: file.originalname,
    image_url: `/uploads/banners/${file.filename}`.replace(/\\/g, "/"),
    order_index: activeCount + index,
    is_active: true,
  }));
  const created = await bannerRepository.createMany(rows);
  return created.map(toBannerResponse);
};

const updateBanner = async (id, payload) => {
  const existing = await bannerRepository.findById(id);
  if (!existing) throw new AppError("Banner không tồn tại", 404);
  const next = await bannerRepository.updateById(id, {
    title: payload?.title ?? existing.title,
    subtitle: payload?.subtitle ?? existing.subtitle,
    cta_text: payload?.cta_text ?? existing.cta_text,
    cta_link: payload?.cta_link ?? existing.cta_link,
    order_index:
      payload?.order_index === undefined ? existing.order_index : Number(payload.order_index || 0),
    is_active:
      payload?.is_active === undefined ? existing.is_active : Boolean(payload.is_active),
  });
  return toBannerResponse(next);
};

const deleteBanner = async (id) => {
  const deleted = await bannerRepository.deleteById(id);
  if (!deleted) throw new AppError("Banner không tồn tại", 404);
  return true;
};

module.exports = {
  listPublicBanners,
  listAdminBanners,
  createBannersFromFiles,
  updateBanner,
  deleteBanner,
};
