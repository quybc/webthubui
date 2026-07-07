const { PancakeConfig } = require("../models");

/**
 * Lấy cấu hình Pancake đầu tiên trong DB
 */
const getConfig = async () => {
  return PancakeConfig.findOne({
    order: [["id", "ASC"]],
  });
};

/**
 * Lưu hoặc cập nhật cấu hình Pancake
 */
const saveConfig = async ({ shop_id, api_key, api_url }) => {
  const existing = await getConfig();
  
  if (existing) {
    existing.shop_id = shop_id;
    existing.api_key = api_key;
    if (api_url) {
      existing.api_url = api_url;
    }
    await existing.save();
    return existing;
  }
  
  return PancakeConfig.create({
    shop_id,
    api_key,
    api_url: api_url || "https://pos.pages.fm/api/v1",
  });
};

module.exports = {
  getConfig,
  saveConfig,
};
