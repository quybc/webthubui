const normalizeVietnamesePhone = (phone) => {
  const raw = String(phone || "").trim();
  if (!raw) return "";

  let digits = raw.replace(/[^\d+]/g, "");
  if (!digits) return "";

  if (digits.startsWith("+84")) {
    digits = `84${digits.slice(3)}`;
  } else if (digits.startsWith("84")) {
    digits = `84${digits.slice(2)}`;
  } else if (digits.startsWith("0")) {
    digits = `84${digits.slice(1)}`;
  }

  digits = digits.replace(/[^\d]/g, "");
  if (!digits.startsWith("84")) return "";
  if (digits.length < 10 || digits.length > 12) return "";
  return digits;
};

const buildPhoneVariants = (phone) => {
  const normalized = normalizeVietnamesePhone(phone);
  if (!normalized) return [];

  const local = normalized.startsWith("84") ? `0${normalized.slice(2)}` : normalized;
  return Array.from(new Set([normalized, local, `+${normalized}`]));
};

module.exports = {
  normalizeVietnamesePhone,
  buildPhoneVariants,
};
