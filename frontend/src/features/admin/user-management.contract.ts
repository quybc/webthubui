export const toCustomerTypeLabel = (value: "retail" | "wholesale") =>
  value === "wholesale" ? "Khách sỉ" : "Khách lẻ";

export const toAccountStatusLabel = (value: "pending" | "approved" | "rejected" | "info_requested" | string) => {
  if (value === "approved") return "Đã duyệt";
  if (value === "rejected") return "Bị từ chối";
  if (value === "info_requested") return "Cần bổ sung TT";
  return "Chờ duyệt";
};

export const buildUserExportQuery = (query: {
  search: string;
  customer_type: "all" | "retail" | "wholesale";
  account_status: "all" | "pending" | "approved" | "rejected";
}) => {
  const params: Record<string, string> = {};
  if (query.search) params.search = query.search;
  if (query.customer_type !== "all") params.customer_type = query.customer_type;
  if (query.account_status !== "all") params.account_status = query.account_status;
  return params;
};
