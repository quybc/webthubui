const pancakeConfigRepository = require("../repositories/pancakeConfig.repository");
const pancakeCustomerRepository = require("../repositories/pancakeCustomer.repository");
const pancakeSyncTaskRepository = require("../repositories/pancakeSyncTask.repository");
const customerMasterService = require("./customerMaster.service");
const AppError = require("../utils/appError");
const { normalizeVietnamesePhone } = require("../utils/phone");

/**
 * Hàm parse an toàn ngày tháng từ Pancake API (hỗ trợ cả Unix timestamp giây, miligiây và chuỗi ISO)
 */
const parsePancakeDate = (dateVal) => {
  if (!dateVal) return null;
  
  if (typeof dateVal === "number" || /^\d+$/.test(dateVal)) {
    const num = Number(dateVal);
    if (num < 10000000000) {
      return new Date(num * 1000);
    }
    return new Date(num);
  }
  
  const parsedDate = new Date(dateVal);
  if (isNaN(parsedDate.getTime())) {
    return null;
  }
  return parsedDate;
};

const extractCustomerIdentity = (customerData = {}) => {
  let rawPhone = customerData.phone || customerData.phone_number || "";
  if (!rawPhone && Array.isArray(customerData.shop_customer_addresses) && customerData.shop_customer_addresses.length > 0) {
    const addr = customerData.shop_customer_addresses.find((item) => item.phone_number);
    if (addr) rawPhone = addr.phone_number;
  }

  let rawName = customerData.name || customerData.full_name || "";
  if (!rawName && Array.isArray(customerData.shop_customer_addresses) && customerData.shop_customer_addresses.length > 0) {
    const addr = customerData.shop_customer_addresses.find((item) => item.full_name);
    if (addr) rawName = addr.full_name;
  }

  let rawEmail = customerData.email || "";
  if (!rawEmail && Array.isArray(customerData.shop_customer_addresses) && customerData.shop_customer_addresses.length > 0) {
    const addr = customerData.shop_customer_addresses.find((item) => item.email);
    if (addr) rawEmail = addr.email;
  }

  const phone = String(rawPhone || "").trim() || null;
  return {
    pancake_customer_id: String(customerData.id || customerData.pancake_customer_id || "").trim() || null,
    full_name: String(rawName || "").trim() || null,
    phone,
    phone_normalized: normalizeVietnamesePhone(phone),
    email: String(rawEmail || "").trim() || null,
    order_count: Number(customerData.order_count) || 0,
    purchased_amount: Number(customerData.purchased_amount) || 0,
    last_order_at: customerData.last_order_at ? parsePancakeDate(customerData.last_order_at) : null,
    inserted_at: customerData.inserted_at ? parsePancakeDate(customerData.inserted_at) : null,
  };
};

const buildPreviewRecord = (customer, dbRecord = null, extra = {}) => ({
  pancake_customer_id: customer.pancake_customer_id || "",
  full_name: customer.full_name || "",
  phone: customer.phone || "",
  phone_normalized: customer.phone_normalized || "",
  email: customer.email || "",
  order_count: Number(customer.order_count) || 0,
  purchased_amount: Number(customer.purchased_amount) || 0,
  last_order_at: customer.last_order_at || null,
  inserted_at: customer.inserted_at || null,
  is_existing: Boolean(dbRecord),
  is_approved: Boolean(dbRecord?.is_approved),
  sync_status: dbRecord?.sync_status || extra.sync_status || "draft",
  sync_note: dbRecord?.sync_note || extra.sync_note || null,
  source: "PANCAKE",
  db_record: dbRecord
    ? {
        id: dbRecord.id,
        pancake_customer_id: dbRecord.pancake_customer_id || "",
        full_name: dbRecord.full_name || "",
        email: dbRecord.email || "",
        phone: dbRecord.phone || "",
        phone_normalized: dbRecord.phone_normalized || "",
        order_count: Number(dbRecord.order_count) || 0,
        purchased_amount: Number(dbRecord.purchased_amount) || 0,
        last_order_at: dbRecord.last_order_at || null,
        inserted_at: dbRecord.inserted_at || null,
        sync_at: dbRecord.sync_at || null,
        is_approved: Boolean(dbRecord.is_approved),
        sync_status: dbRecord.sync_status || "draft",
        sync_note: dbRecord.sync_note || null,
      }
    : null,
});

const formatPreviewDbRecord = (customer) =>
  buildPreviewRecord(
    {
      pancake_customer_id: customer.pancake_customer_id || "",
      full_name: customer.full_name || "",
      phone: customer.phone || "",
      phone_normalized: customer.phone_normalized || "",
      email: customer.email || "",
      order_count: Number(customer.order_count) || 0,
      purchased_amount: Number(customer.purchased_amount) || 0,
      last_order_at: customer.last_order_at || null,
      inserted_at: customer.inserted_at || null,
    },
    customer,
  );

const emptySyncStats = () => ({
  processed: 0,
  inserted: 0,
  updated: 0,
  skipped: 0,
  valid_phone_count: 0,
  invalid_phone_count: 0,
  duplicate_phone_count: 0,
  staged_count: 0,
  approved_count: 0,
  merged_count: 0,
  errors: [],
});

const summarizeTask = (task) => ({
  processed: Number(task.processed || 0),
  inserted: Number(task.inserted || 0),
  updated: Number(task.updated || 0),
  skipped: Number(task.skipped || 0),
  valid_phone_count: Number(task.valid_phone_count || 0),
  invalid_phone_count: Number(task.invalid_phone_count || 0),
  duplicate_phone_count: Number(task.duplicate_phone_count || 0),
  staged_count: Number(task.staged_count || 0),
  approved_count: Number(task.approved_count || 0),
  merged_count: Number(task.merged_count || 0),
});

const syncCustomerMasterMirror = async ({
  pancake_customer_id,
  full_name,
  phone,
  email,
  order_count,
  purchased_amount,
  last_order_at,
  inserted_at,
  is_active = true,
}) => {
  if (!phone) return null;
  return customerMasterService.syncFromPancakeCustomer({
    pancake_customer_id,
    full_name,
    phone,
    email,
    order_count,
    purchased_amount,
    last_order_at,
    inserted_at,
    is_active,
  });
};

const fetchPancakeCustomersPage = async ({ shopId, apiKey, apiUrl, page, limit = 30, search = "" }) => {
  let url = `${apiUrl}/shops/${shopId}/customers?api_key=${apiKey}&page=${page}&limit=${limit}`;
  if (search && String(search).trim()) {
    url += `&search=${encodeURIComponent(String(search).trim())}`;
  }

  const response = await fetch(url, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) {
    const errText = await response.text();
    let errorMsg = `Pancake API trả về mã lỗi HTTP ${response.status}`;
    try {
      const parsed = JSON.parse(errText);
      if (parsed && parsed.message) {
        errorMsg = parsed.message;
      }
    } catch (_err) {}
    throw new Error(errorMsg);
  }

  const result = await response.json();
  if (result && result.success === false) {
    throw new Error(result.message || "Pancake API báo lỗi");
  }

  const customers = result.customers || result.data || [];
  const totalEntries = Number(result.total_entries || result.count || result.total || result.total_count) || 0;
  const totalPages = Number(result.total_pages) || Math.ceil(totalEntries / limit) || page;

  return {
    customers: Array.isArray(customers) ? customers : [],
    totalEntries,
    totalPages,
  };
};

const stagePreparedCustomers = async (preparedCustomers, options = {}) => {
  const {
    approve = false,
    mirrorApproved = false,
    preserveApproval = true,
  } = options;

  const stats = emptySyncStats();
  if (!Array.isArray(preparedCustomers) || preparedCustomers.length === 0) {
    return stats;
  }

  const normalizedPhones = preparedCustomers.map((item) => item.phone_normalized).filter(Boolean);
  const pancakeIds = preparedCustomers.map((item) => item.pancake_customer_id).filter(Boolean);
  const existingRows = await pancakeCustomerRepository.findByPhoneNormalizeds(normalizedPhones);
  const existingByIdRows = await pancakeCustomerRepository.findByPancakeCustomerIds(pancakeIds);
  const existingByNormalized = new Map(existingRows.map((row) => [row.phone_normalized, row]));
  const existingByPancakeId = new Map(existingByIdRows.map((row) => [row.pancake_customer_id, row]));
  const batchPhoneCounts = new Map();

  preparedCustomers.forEach((item) => {
    if (item.phone_normalized) {
      batchPhoneCounts.set(item.phone_normalized, (batchPhoneCounts.get(item.phone_normalized) || 0) + 1);
    }
  });

  for (const item of preparedCustomers) {
    const duplicateInBatch = item.phone_normalized ? (batchPhoneCounts.get(item.phone_normalized) || 0) > 1 : false;
    const existing =
      (item.phone_normalized ? existingByNormalized.get(item.phone_normalized) : null) ||
      (item.pancake_customer_id ? existingByPancakeId.get(item.pancake_customer_id) : null) ||
      null;

    let syncStatus = "draft";
    let syncNote = null;
    let shouldMirror = false;

    if (!item.phone_normalized) {
      if (existing?.is_approved && preserveApproval) {
        syncStatus = existing.sync_status === "merged" ? "merged" : "approved";
        syncNote = existing.sync_note || null;
      } else {
        syncStatus = "invalid_phone";
        syncNote = "Khach hang Pancake khong co so dien thoai hop le";
        stats.invalid_phone_count++;
        stats.skipped++;
      }
    } else if (duplicateInBatch) {
      if (existing?.is_approved && preserveApproval) {
        syncStatus = existing.sync_status === "merged" ? "merged" : "approved";
        syncNote = existing.sync_note || null;
      } else {
        syncStatus = "duplicate_candidate";
        syncNote = "Trung so dien thoai trong batch Pancake";
        stats.duplicate_phone_count++;
        stats.skipped++;
      }
    } else {
      stats.valid_phone_count++;
      if (approve) {
        syncStatus = "approved";
        shouldMirror = mirrorApproved;
        stats.approved_count++;
      } else if (existing?.is_approved && preserveApproval) {
        syncStatus = existing.sync_status === "merged" ? "merged" : "approved";
      } else {
        syncStatus = "draft";
      }
    }

    const payload = {
      pancake_customer_id: item.pancake_customer_id,
      full_name: item.full_name,
      phone: item.phone,
      phone_normalized: item.phone_normalized || null,
      email: item.email,
      source: "PANCAKE",
      sync_at: new Date(),
      order_count: item.order_count,
      purchased_amount: item.purchased_amount,
      last_order_at: item.last_order_at,
      inserted_at: item.inserted_at,
      is_approved: syncStatus === "approved" || syncStatus === "merged",
      sync_status: syncStatus,
      sync_note: syncNote,
      is_active: true,
    };

    let row = null;
    if (existing) {
      row = await pancakeCustomerRepository.update(existing.id, payload);
      stats.updated++;
    } else {
      row = await pancakeCustomerRepository.create(payload);
      stats.inserted++;
    }

    stats.processed++;
    if (syncStatus === "draft") {
      stats.staged_count++;
    }

    if (shouldMirror && item.phone_normalized) {
      await syncCustomerMasterMirror({
        pancake_customer_id: item.pancake_customer_id,
        full_name: item.full_name,
        phone: item.phone,
        email: item.email,
        order_count: item.order_count,
        purchased_amount: item.purchased_amount,
        last_order_at: item.last_order_at,
        inserted_at: item.inserted_at,
        is_active: true,
      });
      row = await pancakeCustomerRepository.update(row.id, {
        sync_status: "merged",
        is_approved: true,
        sync_note: null,
      });
      stats.merged_count++;
    }

    if (row?.phone_normalized) {
      existingByNormalized.set(row.phone_normalized, row);
    }
    if (row?.pancake_customer_id) {
      existingByPancakeId.set(row.pancake_customer_id, row);
    }
  }

  return stats;
};

/**
 * Lấy cấu hình Pancake hiện tại
 */
const getConfig = async () => {
  const config = await pancakeConfigRepository.getConfig();
  if (!config) {
    return {
      shop_id: "",
      api_key: "",
      api_url: "https://pos.pages.fm/api/v1",
    };
  }
  return config;
};

/**
 * Lưu cấu hình Pancake
 */
const saveConfig = async (data) => {
  if (!data.shop_id) {
    throw new AppError("Shop ID là bắt buộc", 400);
  }
  if (!data.api_key) {
    throw new AppError("API Key là bắt buộc", 400);
  }
  
  return pancakeConfigRepository.saveConfig({
    shop_id: data.shop_id.trim(),
    api_key: data.api_key.trim(),
    api_url: data.api_url ? data.api_url.trim() : "https://pos.pages.fm/api/v1",
  });
};

/**
 * Kiểm tra kết nối thử với Pancake API
 */
const testConnection = async (shopId, apiKey, apiUrl) => {
  const targetShopId = shopId?.trim();
  const targetApiKey = apiKey?.trim();
  const targetApiUrl = (apiUrl || "https://pos.pages.fm/api/v1").trim().replace(/\/+$/, "");

  if (!targetShopId || !targetApiKey) {
    throw new AppError("Thiếu thông tin Shop ID hoặc API Key để kiểm tra kết nối", 400);
  }

  try {
    const url = `${targetApiUrl}/shops/${targetShopId}/customers?api_key=${targetApiKey}&limit=1&page=1`;
    const response = await fetch(url, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      const errText = await response.text();
      let errorMsg = `Pancake API trả về mã lỗi HTTP ${response.status}`;
      try {
        const parsed = JSON.parse(errText);
        if (parsed && parsed.message) {
          errorMsg = parsed.message;
        }
      } catch (pe) {}
      throw new Error(errorMsg);
    }

    const result = await response.json();
    if (result && result.success === false) {
      throw new Error(result.message || "Lỗi xác thực từ Pancake");
    }

    return {
      connected: true,
      message: "Kết nối thành công tới Pancake API",
    };
  } catch (error) {
    throw new AppError(`Kết nối thất bại: ${error.message}`, 400);
  }
};

/**
 * Lấy danh sách khách hàng từ Pancake hoặc Cơ sở dữ liệu để xem trước
 */
const previewCustomers = async (page = 1, limit = 20, search = "", sort_by = "", sort_order = "desc", source = "api", start_date = "", end_date = "", is_active = "true") => {
  if (source === "db") {
    try {
      const masterRows = await customerMasterService.listCustomers({
        page,
        limit,
        search,
        is_active,
        order_since: start_date || "",
        order_until: end_date || "",
      });
      const formattedCustomers = masterRows.items
        .filter((item) => item.source !== "WEB")
        .map(formatPreviewDbRecord);

      return {
        customers: formattedCustomers,
        page: Math.max(1, Number(page) || 1),
        limit: Math.max(1, Number(limit) || 20),
        has_more: masterRows.pagination.page < masterRows.pagination.totalPages,
        totalSyncedInDb: masterRows.pagination.total,
        total: masterRows.pagination.total,
        total_pages: masterRows.pagination.totalPages,
      };
    } catch (err) {
      throw new AppError(`Không thể lấy danh sách từ cơ sở dữ liệu: ${err.message}`, 400);
    }
  }

  const config = await pancakeConfigRepository.getConfig();
  if (!config || !config.shop_id || !config.api_key) {
    throw new AppError("Pancake chưa được cấu hình. Vui lòng cấu hình trước khi xem trước danh sách.", 400);
  }

  const shopId = config.shop_id;
  const apiKey = config.api_key;
  const apiUrl = config.api_url.trim().replace(/\/+$/, "");

  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.max(1, Math.min(1000, Number(limit) || 20));

  try {
    // 1. Fetch first page with maximum limit (100) to check totals
    let firstUrl = `${apiUrl}/shops/${shopId}/customers?api_key=${apiKey}&page=1&limit=30`;
    if (search && String(search).trim()) {
      firstUrl += `&search=${encodeURIComponent(String(search).trim())}`;
    }

    const firstResponse = await fetch(firstUrl, {
      method: "GET",
      headers: { "Content-Type": "application/json" },
    });

    if (!firstResponse.ok) {
      const errText = await firstResponse.text();
      let errorMsg = `Pancake API trả về mã lỗi HTTP ${firstResponse.status}`;
      try {
        const parsed = JSON.parse(errText);
        if (parsed && parsed.message) errorMsg = parsed.message;
      } catch (pe) {}
      throw new Error(errorMsg);
    }

    const firstResult = await firstResponse.json();
    if (firstResult && firstResult.success === false) {
      throw new Error(firstResult.message || "Lỗi khi lấy dữ liệu từ Pancake");
    }

    const firstPageCustomers = firstResult.customers || firstResult.data || [];
    let allRawCustomers = [...firstPageCustomers];

    const totalEntries = Number(firstResult.total_entries || firstResult.count || firstResult.total || firstResult.total_count) || 0;
    const totalPages = Number(firstResult.total_pages) || Math.ceil(totalEntries / 30) || 1;

    // 2. Pre-fetch remaining pages (parallel if no date filter, sequential with early-break if date filter is active)
    const maxPagesToFetch = Math.min(totalPages, 5); // Chỉ pre-fetch tối đa 5 trang (150 khách hàng) để đảm bảo tốc độ phản hồi API cực nhanh

    let shouldFetchMore = true;
    if (start_date && firstPageCustomers.length > 0) {
      const lastCust = firstPageCustomers[firstPageCustomers.length - 1];
      const lastCustDate = lastCust.inserted_at ? new Date(lastCust.inserted_at) : null;
      const start = new Date(start_date + "T00:00:00.000Z");
      if (lastCustDate && lastCustDate < start) {
        shouldFetchMore = false;
      }
    }

    if (maxPagesToFetch > 1 && shouldFetchMore) {
      if (start_date) {
        // Fetch sequentially so we can break early if we go past start_date
        for (let p = 2; p <= maxPagesToFetch; p++) {
          let pageUrl = `${apiUrl}/shops/${shopId}/customers?api_key=${apiKey}&page=${p}&limit=30`;
          if (search && String(search).trim()) {
            pageUrl += `&search=${encodeURIComponent(String(search).trim())}`;
          }
          try {
            const pageRes = await fetch(pageUrl, {
              method: "GET",
              headers: { "Content-Type": "application/json" },
            });
            if (!pageRes.ok) break;
            const pageJson = await pageRes.json();
            const pageCustomers = pageJson.customers || pageJson.data || [];
            if (pageCustomers.length === 0) break;
            
            allRawCustomers = allRawCustomers.concat(pageCustomers);

            const lastCust = pageCustomers[pageCustomers.length - 1];
            const lastCustDate = lastCust.inserted_at ? new Date(lastCust.inserted_at) : null;
            const start = new Date(start_date + "T00:00:00.000Z");
            if (lastCustDate && lastCustDate < start) {
              break; // Early break! We reached older customers
            }
          } catch (e) {
            break;
          }
        }
      } else {
        // Parallel fetch for raw speed when no date filter is selected
        const promises = [];
        for (let p = 2; p <= maxPagesToFetch; p++) {
          let pageUrl = `${apiUrl}/shops/${shopId}/customers?api_key=${apiKey}&page=${p}&limit=30`;
          if (search && String(search).trim()) {
            pageUrl += `&search=${encodeURIComponent(String(search).trim())}`;
          }
          promises.push(
            fetch(pageUrl, {
              method: "GET",
              headers: { "Content-Type": "application/json" },
            })
              .then(res => res.ok ? res.json() : null)
              .then(json => json ? (json.customers || json.data || []) : [])
              .catch(() => [])
          );
        }

        const pagesResults = await Promise.all(promises);
        pagesResults.forEach(pageCustomers => {
          allRawCustomers = allRawCustomers.concat(pageCustomers);
        });
      }
    }

    // 3. Map raw customers, apply date filtering, and resolve DB existence
    const previewList = [];
    for (const c of allRawCustomers) {
      // Apply live API date range filtering
      const insertedAt = c.inserted_at ? parsePancakeDate(c.inserted_at) : null;
      if (start_date && end_date && insertedAt) {
        const start = new Date(start_date + "T00:00:00.000Z");
        const end = new Date(end_date + "T23:59:59.999Z");
        if (insertedAt < start || insertedAt > end) {
          continue; // Skip customer
        }
      }

      let rawPhone = c.phone || c.phone_number || "";
      if (!rawPhone && Array.isArray(c.shop_customer_addresses) && c.shop_customer_addresses.length > 0) {
        const addr = c.shop_customer_addresses.find(a => a.phone_number);
        if (addr) {
          rawPhone = addr.phone_number;
        }
      }

      const phone = String(rawPhone).trim();
      const pancakeCustomerId = String(c.id || c.pancake_customer_id || "").trim();
      
      let rawName = c.name || c.full_name || "";
      if (!rawName && Array.isArray(c.shop_customer_addresses) && c.shop_customer_addresses.length > 0) {
        const addr = c.shop_customer_addresses.find(a => a.full_name);
        if (addr) {
          rawName = addr.full_name;
        }
      }
      const fullName = String(rawName).trim();

      let rawEmail = c.email || "";
      if (!rawEmail && Array.isArray(c.shop_customer_addresses) && c.shop_customer_addresses.length > 0) {
        const addr = c.shop_customer_addresses.find(a => a.email);
        if (addr) {
          rawEmail = addr.email;
        }
      }
      const email = String(rawEmail).trim();

      let isExisting = false;
      let dbRecord = null;

      if (phone) {
        const found = await pancakeCustomerRepository.findByPhone(phone);
        if (found) {
          isExisting = true;
          dbRecord = {
            id: found.id,
            pancake_customer_id: found.pancake_customer_id,
            full_name: found.full_name,
            email: found.email,
            order_count: found.order_count,
            purchased_amount: found.purchased_amount,
            last_order_at: found.last_order_at,
            inserted_at: found.inserted_at,
            sync_at: found.sync_at,
            is_approved: found.is_approved || false,
          };
        }
      }

      previewList.push({
        pancake_customer_id: pancakeCustomerId,
        full_name: fullName,
        phone: phone,
        email: email,
        order_count: Number(c.order_count) || 0,
        purchased_amount: Number(c.purchased_amount) || 0,
        last_order_at: c.last_order_at ? parsePancakeDate(c.last_order_at) : null,
        inserted_at: c.inserted_at ? parsePancakeDate(c.inserted_at) : null,
        is_existing: isExisting,
        is_approved: dbRecord ? dbRecord.is_approved : false,
        db_record: dbRecord,
      });
    }

    // 4. Sort globally in Node.js on the pre-fetched list
    if (sort_by) {
      previewList.sort((a, b) => {
        let valA = a[sort_by];
        let valB = b[sort_by];
        
        if (sort_by === "last_order_at" || sort_by === "inserted_at") {
          valA = valA ? new Date(valA).getTime() : 0;
          valB = valB ? new Date(valB).getTime() : 0;
        } else {
          valA = Number(valA) || 0;
          valB = Number(valB) || 0;
        }

        if (valA < valB) return sort_order === "asc" ? -1 : 1;
        if (valA > valB) return sort_order === "asc" ? 1 : -1;
        return 0;
      });
    }

    // 5. Paginate the globally sorted list
    const startIndex = (safePage - 1) * safeLimit;
    const paginatedList = previewList.slice(startIndex, startIndex + safeLimit);

    const stats = await pancakeCustomerRepository.getStats();

    const isDateFiltered = !!(start_date || end_date);

    return {
      customers: paginatedList,
      page: safePage,
      limit: safeLimit,
      has_more: startIndex + safeLimit < previewList.length,
      totalSyncedInDb: stats.totalSynced,
      total: isDateFiltered ? previewList.length : (totalEntries || previewList.length),
      total_pages: isDateFiltered ? Math.ceil(previewList.length / safeLimit) : (totalPages || Math.ceil(previewList.length / safeLimit)),
    };
  } catch (error) {
    throw new AppError(`Không thể lấy danh sách xem trước từ Pancake: ${error.message}`, 400);
  }
};

/**
 * Đồng bộ chọn lọc danh sách khách hàng đã được Admin PHÊ DUYỆT
 */
const syncSelectedCustomers = async (selectedCustomers) => {
  if (!Array.isArray(selectedCustomers) || selectedCustomers.length === 0) {
    throw new AppError("Danh sách khách hàng đồng bộ trống", 400);
  }

  let totalProcessed = 0;
  let insertedCount = 0;
  let updatedCount = 0;
  const errorLogs = [];

  for (const customer of selectedCustomers) {
    try {
      const rawPhone = customer.phone;
      if (!rawPhone) {
        errorLogs.push(`Bỏ qua khách hàng ID ${customer.pancake_customer_id || "K/D"} do thiếu số điện thoại.`);
        continue;
      }

      const phone = String(rawPhone).trim();
      const fullName = (customer.full_name || "").trim();
      const email = (customer.email || "").trim();
      const pancakeCustomerId = String(customer.pancake_customer_id || "").trim();

      const orderCount = Number(customer.order_count) || 0;
      const purchasedAmount = Number(customer.purchased_amount) || 0;
      const lastOrderAt = customer.last_order_at || null;
      const insertedAt = customer.inserted_at || null;

      const existing = await pancakeCustomerRepository.findByPhone(phone);
      if (existing) {
        await pancakeCustomerRepository.update(existing.id, {
          pancake_customer_id: pancakeCustomerId,
          full_name: fullName,
          email: email || null,
          sync_at: new Date(),
          order_count: orderCount,
          purchased_amount: purchasedAmount,
          last_order_at: lastOrderAt,
          inserted_at: insertedAt,
          is_approved: true, // Phê duyệt khách hàng khi Admin đồng ý chọn
        });
        updatedCount++;
      } else {
        await pancakeCustomerRepository.create({
          pancake_customer_id: pancakeCustomerId,
          full_name: fullName,
          phone: phone,
          email: email || null,
          source: "PANCAKE",
          sync_at: new Date(),
          order_count: orderCount,
          purchased_amount: purchasedAmount,
          last_order_at: lastOrderAt,
          inserted_at: insertedAt,
          is_approved: true, // Phê duyệt khách hàng khi Admin đồng ý chọn
        });
        insertedCount++;
      }
      await syncCustomerMasterMirror({
        pancake_customer_id: pancakeCustomerId,
        full_name: fullName,
        phone,
        email: email || null,
        order_count: orderCount,
        purchased_amount: purchasedAmount,
        last_order_at: lastOrderAt,
        inserted_at: insertedAt,
        is_active: true,
      });
      totalProcessed++;
    } catch (err) {
      errorLogs.push(`Lỗi khi đồng bộ khách hàng ${customer.full_name || customer.phone}: ${err.message}`);
    }
  }

  const stats = await pancakeCustomerRepository.getStats();

  return {
    success: true,
    processed: totalProcessed,
    inserted: insertedCount,
    updated: updatedCount,
    totalSynced: stats.totalSynced,
    errors: errorLogs,
  };
};

/**
 * Đồng bộ khách hàng từ Pancake sang PostgreSQL (hỗ trợ đồng bộ theo trang hoặc toàn bộ cuốn chiếu có lọc ngày)
 */
const syncCustomers = async (targetPage = null, start_date = "", end_date = "") => {
  const config = await pancakeConfigRepository.getConfig();
  if (!config || !config.shop_id || !config.api_key) {
    throw new AppError("Pancake chưa được cấu hình. Vui lòng cấu hình trước khi đồng bộ.", 400);
  }

  const shopId = config.shop_id;
  const apiKey = config.api_key;
  const apiUrl = config.api_url.trim().replace(/\/+$/, "");

  let page = targetPage ? Number(targetPage) : 1;
  const limit = 30; // Giới hạn trang Pancake trả về (cố định là 30 khách/trang)
  let hasMore = true;
  
  let totalProcessed = 0;
  let insertedCount = 0;
  let updatedCount = 0;
  const errorLogs = [];

  while (hasMore) {
    try {
      const url = `${apiUrl}/shops/${shopId}/customers?api_key=${apiKey}&page=${page}&limit=${limit}`;
      const response = await fetch(url, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        const errText = await response.text();
        let errorMsg = `Lỗi HTTP ${response.status} khi tải trang ${page}`;
        try {
          const parsed = JSON.parse(errText);
          if (parsed && parsed.message) {
            errorMsg = parsed.message;
          }
        } catch (pe) {}
        throw new Error(errorMsg);
      }

      const result = await response.json();
      if (result && result.success === false) {
        throw new Error(result.message || "Pancake API báo lỗi đồng bộ");
      }

      const customers = result.customers || result.data || [];
      if (!Array.isArray(customers) || customers.length === 0) {
        hasMore = false;
        break;
      }

      const totalEntries = Number(result.total_entries || result.count || result.total || result.total_count) || 0;
      const totalPages = Number(result.total_pages) || Math.ceil(totalEntries / limit) || page;

      for (const customerData of customers) {
        try {
          const insertedAt = customerData.inserted_at ? parsePancakeDate(customerData.inserted_at) : null;
          
          // Lọc khoảng ngày đăng ký Pancake (inserted_at)
          if (start_date && end_date && insertedAt) {
            const start = new Date(start_date + "T00:00:00.000Z");
            const end = new Date(end_date + "T23:59:59.999Z");
            
            if (insertedAt < start) {
              // Vì Pancake trả về giảm dần theo inserted_at, mọi dòng sau đều cũ hơn start_date
              // Ta có thể ngừng đồng bộ toàn cục lập tức!
              hasMore = false;
              break;
            }
            if (insertedAt > end) {
              // Bỏ qua dòng mới hơn khoảng ngày nhưng tiếp tục lặp dòng cũ hơn
              continue;
            }
          }

          let rawPhone = customerData.phone || customerData.phone_number;
          if (!rawPhone && Array.isArray(customerData.shop_customer_addresses) && customerData.shop_customer_addresses.length > 0) {
            const addr = customerData.shop_customer_addresses.find(a => a.phone_number);
            if (addr) {
              rawPhone = addr.phone_number;
            }
          }

          if (!rawPhone) {
            errorLogs.push(`Bỏ qua khách hàng ID ${customerData.id} do không có số điện thoại.`);
            continue;
          }

          const phone = String(rawPhone).trim();
          
          let rawName = customerData.name || customerData.full_name || "";
          if (!rawName && Array.isArray(customerData.shop_customer_addresses) && customerData.shop_customer_addresses.length > 0) {
            const addr = customerData.shop_customer_addresses.find(a => a.full_name);
            if (addr) {
              rawName = addr.full_name;
            }
          }
          const fullName = String(rawName).trim();

          let rawEmail = customerData.email || "";
          if (!rawEmail && Array.isArray(customerData.shop_customer_addresses) && customerData.shop_customer_addresses.length > 0) {
            const addr = customerData.shop_customer_addresses.find(a => a.email);
            if (addr) {
              rawEmail = addr.email;
            }
          }
          const email = String(rawEmail).trim();
          
          const pancakeCustomerId = String(customerData.id || customerData.pancake_customer_id || "").trim();

          const orderCount = Number(customerData.order_count) || 0;
          const purchasedAmount = Number(customerData.purchased_amount) || 0;
          const lastOrderAt = customerData.last_order_at || null;
          const customerInsertedAt = customerData.inserted_at || null;

          const existing = await pancakeCustomerRepository.findByPhone(phone);
          if (existing) {
            await pancakeCustomerRepository.update(existing.id, {
              pancake_customer_id: pancakeCustomerId,
              full_name: fullName,
              email: email || null,
              sync_at: new Date(),
              order_count: orderCount,
              purchased_amount: purchasedAmount,
              last_order_at: lastOrderAt ? parsePancakeDate(lastOrderAt) : null,
              inserted_at: customerInsertedAt ? parsePancakeDate(customerInsertedAt) : null,
              // Giữ nguyên trạng thái phê duyệt cũ (nếu đã được duyệt thì vẫn duyệt, nếu là nháp thì vẫn nháp)
            });
            updatedCount++;
          } else {
            await pancakeCustomerRepository.create({
              pancake_customer_id: pancakeCustomerId,
              full_name: fullName,
              phone: phone,
              email: email || null,
              source: "PANCAKE",
              sync_at: new Date(),
              order_count: orderCount,
              purchased_amount: purchasedAmount,
              last_order_at: lastOrderAt ? parsePancakeDate(lastOrderAt) : null,
              inserted_at: customerInsertedAt ? parsePancakeDate(customerInsertedAt) : null,
              is_approved: false, // Đồng bộ hàng loạt mặc định để ở trạng thái NHÁP (chưa phê duyệt)
            });
            insertedCount++;
          }
          await syncCustomerMasterMirror({
            pancake_customer_id: pancakeCustomerId,
            full_name: fullName,
            phone,
            email: email || null,
            order_count: orderCount,
            purchased_amount: purchasedAmount,
            last_order_at: lastOrderAt ? parsePancakeDate(lastOrderAt) : null,
            inserted_at: customerInsertedAt ? parsePancakeDate(customerInsertedAt) : null,
            is_active: true,
          });
          totalProcessed++;
        } catch (innerError) {
          errorLogs.push(`Lỗi khi lưu khách hàng ${customerData.name || customerData.id}: ${innerError.message}`);
        }
      }

      if (!hasMore) {
        break;
      }

      if (targetPage !== null) {
        hasMore = false;
      } else {
        if (page >= totalPages || customers.length === 0) {
          hasMore = false;
        } else {
          page++;
        }
      }
    } catch (error) {
      errorLogs.push(`Lỗi nghiêm trọng khi tải dữ liệu tại trang ${page}: ${error.message}`);
      hasMore = false;
    }
  }

  const stats = await pancakeCustomerRepository.getStats();

  return {
    success: true,
    processed: totalProcessed,
    inserted: insertedCount,
    updated: updatedCount,
    totalSynced: stats.totalSynced,
    errors: errorLogs,
    has_more: hasMore,
  };
};

const globalSyncTasks = new Map();

/**
 * Sinh ID ngẫu nhiên cho sync task
 */
const generateTaskId = () => {
  return "task_" + Date.now() + "_" + Math.floor(Math.random() * 1000);
};

/**
 * Khởi tạo đồng bộ nền khách hàng Pancake có lọc thời gian
 */
const startBackgroundSync = async (months) => {
  const config = await pancakeConfigRepository.getConfig();
  if (!config || !config.shop_id || !config.api_key) {
    throw new AppError("Pancake chưa được cấu hình. Vui lòng cấu hình trước khi đồng bộ.", 400);
  }

  const taskId = generateTaskId();
  globalSyncTasks.set(taskId, {
    id: taskId,
    status: "running",
    total_pages: 0,
    current_page: 0,
    processed: 0,
    inserted: 0,
    updated: 0,
    skipped: 0,
    errors: [],
    has_more: true,
  });

  // Chạy nền, không await
  runBackgroundSync(taskId, config, months).catch(err => {
    const task = globalSyncTasks.get(taskId);
    if (task) {
      task.status = "failed";
      task.errors.push(err.message);
    }
  });

  return { task_id: taskId };
};

/**
 * Lấy trạng thái của Sync Task
 */
const getSyncStatus = (taskId) => {
  const task = globalSyncTasks.get(taskId);
  if (!task) {
    throw new AppError("Không tìm thấy tác vụ đồng bộ", 404);
  }
  return task;
};

/**
 * Lấy task đồng bộ nền đang hoạt động (running hoặc paused)
 */
const getActiveSyncTask = () => {
  for (const [taskId, task] of globalSyncTasks.entries()) {
    if (task.status === "running" || task.status === "paused") {
      return { taskId, ...task };
    }
  }
  return null;
};

/**
 * Tạm dừng task đồng bộ nền
 */
const pauseSyncTask = (taskId) => {
  const task = globalSyncTasks.get(taskId);
  if (!task) {
    throw new AppError("Không tìm thấy tác vụ đồng bộ", 404);
  }
  task.status = "paused";
  return task;
};

/**
 * Tiếp tục task đồng bộ nền
 */
const resumeSyncTask = (taskId) => {
  const task = globalSyncTasks.get(taskId);
  if (!task) {
    throw new AppError("Không tìm thấy tác vụ đồng bộ", 404);
  }
  task.status = "running";
  return task;
};

/**
 * Hủy task đồng bộ nền
 */
const cancelSyncTask = (taskId) => {
  const task = globalSyncTasks.get(taskId);
  if (!task) {
    throw new AppError("Không tìm thấy tác vụ đồng bộ", 404);
  }
  task.status = "failed";
  task.errors.push("Bị hủy bởi quản trị viên");
  return task;
};

/**
 * Hàm async thực hiện đồng bộ background
 */
const runBackgroundSync = async (taskId, config, months) => {
  const task = globalSyncTasks.get(taskId);
  if (!task) return;

  const shopId = config.shop_id;
  const apiKey = config.api_key;
  const apiUrl = config.api_url.trim().replace(/\/+$/, "");

  let page = 1;
  const limit = 30; // Quét 30 khách hàng mỗi trang (Pancake API POS mặc định trả về tối đa 30 khách/trang)
  let hasMore = true;
  
  // Tính start_date để lọc
  let startDateLimit = null;
  if (months && months !== "all") {
    const numMonths = Number(months) || 12;
    startDateLimit = new Date();
    startDateLimit.setMonth(startDateLimit.getMonth() - numMonths);
  }

  const loyaltyService = require("./loyalty.service");

  while (hasMore) {
    try {
      // Chờ nếu bị paused
      while (task.status === "paused") {
        const currentTask = globalSyncTasks.get(taskId);
        if (!currentTask || currentTask.status === "failed" || currentTask.status === "completed") {
          break;
        }
        await new Promise(resolve => setTimeout(resolve, 500));
      }

      if (task.status === "failed" || task.status === "completed") {
        hasMore = false;
        break;
      }

      task.current_page = page;
      
      const url = `${apiUrl}/shops/${shopId}/customers?api_key=${apiKey}&page=${page}&limit=${limit}`;
      const response = await fetch(url, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });

      if (!response.ok) {
        throw new Error(`Lỗi HTTP ${response.status} khi tải trang ${page}`);
      }

      const result = await response.json();
      if (result && result.success === false) {
        throw new Error(result.message || "Pancake API báo lỗi");
      }

      const customers = result.customers || result.data || [];
      if (!Array.isArray(customers) || customers.length === 0) {
        hasMore = false;
        break;
      }

      const totalEntries = Number(result.total_entries || result.count || result.total || result.total_count) || 0;
      task.total_pages = Math.ceil(totalEntries / limit) || page;

      let validInPage = 0;
      for (const customerData of customers) {
        try {
          const lastOrderAt = customerData.last_order_at ? parsePancakeDate(customerData.last_order_at) : null;
          const insertedAt = customerData.inserted_at ? parsePancakeDate(customerData.inserted_at) : null;
          const latestActivity = lastOrderAt || insertedAt;
          
          // Lọc theo thời gian hoạt động gần nhất (nếu có đơn hàng phát sinh hoặc tạo tài khoản trong khoảng tháng cấu hình)
          if (startDateLimit) {
            if (!latestActivity || latestActivity < startDateLimit) {
              task.skipped++;
              task.processed++;
              continue;
            }
          }

          validInPage++;

          let rawPhone = customerData.phone || customerData.phone_number;
          if (!rawPhone && Array.isArray(customerData.shop_customer_addresses) && customerData.shop_customer_addresses.length > 0) {
            const addr = customerData.shop_customer_addresses.find(a => a.phone_number);
            if (addr) rawPhone = addr.phone_number;
          }

          if (!rawPhone) {
            task.skipped++;
            task.processed++;
            continue;
          }

          const phone = String(rawPhone).trim();
          let rawName = customerData.name || customerData.full_name || "";
          if (!rawName && Array.isArray(customerData.shop_customer_addresses) && customerData.shop_customer_addresses.length > 0) {
            const addr = customerData.shop_customer_addresses.find(a => a.full_name);
            if (addr) rawName = addr.full_name;
          }
          const fullName = String(rawName).trim();

          let rawEmail = customerData.email || "";
          if (!rawEmail && Array.isArray(customerData.shop_customer_addresses) && customerData.shop_customer_addresses.length > 0) {
            const addr = customerData.shop_customer_addresses.find(a => a.email);
            if (addr) rawEmail = addr.email;
          }
          const email = String(rawEmail).trim();
          
          const pancakeCustomerId = String(customerData.id || "").trim();
          const orderCount = Number(customerData.order_count) || 0;
          const purchasedAmount = Number(customerData.purchased_amount) || 0;
          const customerInsertedAt = customerData.inserted_at || null;

          const existing = await pancakeCustomerRepository.findByPhone(phone);
          if (existing) {
            await pancakeCustomerRepository.update(existing.id, {
              pancake_customer_id: pancakeCustomerId,
              full_name: fullName,
              email: email || null,
              sync_at: new Date(),
              order_count: orderCount,
              purchased_amount: purchasedAmount,
              last_order_at: lastOrderAt,
              inserted_at: customerInsertedAt ? parsePancakeDate(customerInsertedAt) : null,
              is_active: true, // Auto active khi sync được
            });
            task.updated++;
          } else {
            await pancakeCustomerRepository.create({
              pancake_customer_id: pancakeCustomerId,
              full_name: fullName,
              phone: phone,
              email: email || null,
              source: "PANCAKE",
              sync_at: new Date(),
              order_count: orderCount,
              purchased_amount: purchasedAmount,
              last_order_at: lastOrderAt,
              inserted_at: customerInsertedAt ? parsePancakeDate(customerInsertedAt) : null,
              is_approved: true, // Auto duyệt khi sync nền
              is_active: true,
            });
            task.inserted++;
          }
          await syncCustomerMasterMirror({
            pancake_customer_id: pancakeCustomerId,
            full_name: fullName,
            phone,
            email: email || null,
            order_count: orderCount,
            purchased_amount: purchasedAmount,
            last_order_at: lastOrderAt,
            inserted_at: customerInsertedAt ? parsePancakeDate(customerInsertedAt) : null,
            is_active: true,
          });

          // recalculate VIP
          const userRepo = require("../repositories/user.repository");
          const webUser = await userRepo.findByPhone(phone);
          if (webUser) {
            await loyaltyService.recalculateUserLevel(webUser.id).catch(() => {});
          }

          task.processed++;
        } catch (innerError) {
          task.errors.push(`Lỗi khi lưu khách hàng ${customerData.name || customerData.id}: ${innerError.message}`);
        }
      }

      if (startDateLimit && validInPage === 0 && customers.length > 0) {
        hasMore = false; // Dừng sớm vì đã quét đến nhóm khách hàng cũ hơn giới hạn lọc
      } else if (page >= task.total_pages || customers.length === 0) {
        hasMore = false;
      } else {
        page++;
      }

      // Delay nhẹ 150ms để chống rate limit
      await new Promise(resolve => setTimeout(resolve, 150));
    } catch (error) {
      task.errors.push(`Lỗi tại trang ${page}: ${error.message}`);
      hasMore = false;
    }
  }

  task.status = "completed";
  task.has_more = false;

  // Xoá task khỏi map sau 1 tiếng
  setTimeout(() => {
    globalSyncTasks.delete(taskId);
  }, 3600 * 1000);
};

/**
 * Đồng bộ gia tăng (chỉ lấy trang đầu và dừng khi gặp trùng khớp)
 */
const incrementalSync = async () => {
  const config = await pancakeConfigRepository.getConfig();
  if (!config || !config.shop_id || !config.api_key) return;

  const shopId = config.shop_id;
  const apiKey = config.api_key;
  const apiUrl = config.api_url.trim().replace(/\/+$/, "");

  let page = 1;
  const limit = 30;
  let hasMore = true;

  const loyaltyService = require("./loyalty.service");

  while (hasMore) {
    try {
      const url = `${apiUrl}/shops/${shopId}/customers?api_key=${apiKey}&page=${page}&limit=${limit}`;
      const response = await fetch(url, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });

      if (!response.ok) break;

      const result = await response.json();
      if (!result || result.success === false) break;

      const customers = result.customers || result.data || [];
      if (!Array.isArray(customers) || customers.length === 0) break;

      let foundExistingUnchanged = false;

      for (const customerData of customers) {
        let rawPhone = customerData.phone || customerData.phone_number;
        if (!rawPhone && Array.isArray(customerData.shop_customer_addresses) && customerData.shop_customer_addresses.length > 0) {
          const addr = customerData.shop_customer_addresses.find(a => a.phone_number);
          if (addr) rawPhone = addr.phone_number;
        }
        if (!rawPhone) continue;

        const phone = String(rawPhone).trim();
        const existing = await pancakeCustomerRepository.findByPhone(phone);

        const lastOrderAt = customerData.last_order_at ? parsePancakeDate(customerData.last_order_at) : null;
        
        if (existing && existing.order_count === Number(customerData.order_count) && 
            existing.purchased_amount === Number(customerData.purchased_amount)) {
          foundExistingUnchanged = true;
          continue;
        }

        const fullName = String(customerData.name || customerData.full_name || "").trim();
        const email = String(customerData.email || "").trim();
        const pancakeCustomerId = String(customerData.id || "").trim();
        const orderCount = Number(customerData.order_count) || 0;
        const purchasedAmount = Number(customerData.purchased_amount) || 0;

        if (existing) {
          await pancakeCustomerRepository.update(existing.id, {
            pancake_customer_id: pancakeCustomerId,
            full_name: fullName,
            email: email || null,
            sync_at: new Date(),
            order_count: orderCount,
            purchased_amount: purchasedAmount,
            last_order_at: lastOrderAt,
            is_active: true,
          });
        } else {
          await pancakeCustomerRepository.create({
            pancake_customer_id: pancakeCustomerId,
            full_name: fullName,
            phone: phone,
            email: email || null,
            source: "PANCAKE",
            sync_at: new Date(),
            order_count: orderCount,
            purchased_amount: purchasedAmount,
            last_order_at: lastOrderAt,
            is_approved: true,
            is_active: true,
          });
        }
        await syncCustomerMasterMirror({
          pancake_customer_id: pancakeCustomerId,
          full_name: fullName,
          phone,
          email: email || null,
          order_count: orderCount,
          purchased_amount: purchasedAmount,
          last_order_at: lastOrderAt,
          inserted_at: customerData.inserted_at ? parsePancakeDate(customerData.inserted_at) : null,
          is_active: true,
        });

        // recalculate VIP
        const userRepo = require("../repositories/user.repository");
        const webUser = await userRepo.findByPhone(phone);
        if (webUser) {
          await loyaltyService.recalculateUserLevel(webUser.id).catch(() => {});
        }
      }

      if (foundExistingUnchanged || customers.length < limit) {
        hasMore = false;
      } else {
        page++;
      }
      
      await new Promise(resolve => setTimeout(resolve, 150));
    } catch (e) {
      break;
    }
  }
};

/**
 * Cập nhật Inactive cho khách hàng không phát sinh đơn trong X tháng
 */
const deactivateInactiveCustomers = async (months = 12) => {
  const { PancakeCustomer } = require("../models");
  const { Op } = require("sequelize");
  const limitDate = new Date();
  limitDate.setMonth(limitDate.getMonth() - months);

  try {
    const [affectedCount] = await PancakeCustomer.update(
      { is_active: false },
      {
        where: {
          is_active: true,
          [Op.or]: [
            { last_order_at: { [Op.lt]: limitDate } },
            { last_order_at: null }
          ]
        }
      }
    );
    return affectedCount;
  } catch (error) {
    console.error("Lỗi khi deactive khách hàng inactive:", error);
    return 0;
  }
};

/**
 * Khởi tạo interval jobs chạy ngầm (incremental sync và deactive)
 */
const initIntervalJobs = () => {
  console.log("Khởi chạy các tác vụ đồng bộ Pancake định kỳ...");
  
  // Chạy incremental sync mỗi 1 giờ
  setInterval(() => {
    incrementalSync().catch(err => console.error("Lỗi incremental sync:", err));
  }, 3600 * 1000);

  // Chạy quét inactive khách hàng mỗi 24 giờ
  setInterval(() => {
    deactivateInactiveCustomers(12).catch(err => console.error("Lỗi deactive inactive khách hàng:", err));
  }, 24 * 3600 * 1000);
};

const activeBackgroundRunners = new Set();

const previewCustomersV2 = async (page = 1, limit = 20, search = "", sort_by = "", sort_order = "desc", source = "api", start_date = "", end_date = "", is_active = "true", approval_status = "all") => {
  if (source === "db") {
    const result = await pancakeCustomerRepository.listCustomers({
      page,
      limit,
      search,
      sort_by,
      sort_order,
      start_date,
      end_date,
      is_active,
      approval_status,
    });
    const stats = await pancakeCustomerRepository.getStats();
    return {
      customers: result.rows.map(formatPreviewDbRecord),
      page: result.page,
      limit: result.limit,
      has_more: result.page < Math.max(1, Math.ceil(result.count / result.limit)),
      totalSyncedInDb: stats.totalSynced,
      total: result.count,
      total_pages: Math.max(1, Math.ceil(result.count / result.limit)),
      ...stats,
      preview_scope: "database",
    };
  }

  const config = await pancakeConfigRepository.getConfig();
  if (!config || !config.shop_id || !config.api_key) {
    throw new AppError("Pancake chua duoc cau hinh. Vui long cau hinh truoc khi xem truoc danh sach.", 400);
  }

  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.max(1, Math.min(100, Number(limit) || 20));
  const { customers, totalEntries, totalPages } = await fetchPancakeCustomersPage({
    shopId: config.shop_id,
    apiKey: config.api_key,
    apiUrl: config.api_url.trim().replace(/\/+$/, ""),
    page: safePage,
    limit: safeLimit,
    search,
  });

  const prepared = customers
    .map(extractCustomerIdentity)
    .filter((item) => {
      if (start_date && end_date && item.inserted_at) {
        const start = new Date(`${start_date}T00:00:00.000Z`);
        const end = new Date(`${end_date}T23:59:59.999Z`);
        return item.inserted_at >= start && item.inserted_at <= end;
      }
      return true;
    });

  const existingRows = await pancakeCustomerRepository.findByPhoneNormalizeds(prepared.map((item) => item.phone_normalized).filter(Boolean));
  const existingByNormalized = new Map(existingRows.map((row) => [row.phone_normalized, row]));
  const phoneCounts = new Map();
  prepared.forEach((item) => {
    if (item.phone_normalized) {
      phoneCounts.set(item.phone_normalized, (phoneCounts.get(item.phone_normalized) || 0) + 1);
    }
  });

  const stats = emptySyncStats();
  const previewList = prepared.map((item) => {
    const duplicateInBatch = item.phone_normalized ? (phoneCounts.get(item.phone_normalized) || 0) > 1 : false;
    const existing = item.phone_normalized ? existingByNormalized.get(item.phone_normalized) || null : null;
    if (!item.phone_normalized) stats.invalid_phone_count++;
    else if (duplicateInBatch) stats.duplicate_phone_count++;
    else stats.valid_phone_count++;

    return buildPreviewRecord(item, existing, {
      sync_status: !item.phone_normalized ? "invalid_phone" : duplicateInBatch ? "duplicate_candidate" : existing?.sync_status || "draft",
      sync_note: !item.phone_normalized
        ? "Khach hang Pancake khong co so dien thoai hop le"
        : duplicateInBatch
          ? "Trung so dien thoai trong trang preview hien tai"
          : null,
    });
  });

  const dbStats = await pancakeCustomerRepository.getStats();
  return {
    customers: previewList,
    page: safePage,
    limit: safeLimit,
    has_more: safePage < totalPages,
    totalSyncedInDb: dbStats.totalSynced,
    total: totalEntries || previewList.length,
    total_pages: totalPages || 1,
    ...stats,
    preview_scope: "api_page_sample",
  };
};

const syncSelectedCustomersV2 = async (selectedCustomers) => {
  if (!Array.isArray(selectedCustomers) || selectedCustomers.length === 0) {
    throw new AppError("Danh sach khach hang dong bo trong", 400);
  }
  const prepared = selectedCustomers.map(extractCustomerIdentity);
  const stats = await stagePreparedCustomers(prepared, {
    approve: true,
    mirrorApproved: true,
    preserveApproval: true,
  });
  const totals = await pancakeCustomerRepository.getStats();
  return {
    success: true,
    ...stats,
    totalSynced: totals.totalSynced,
    has_more: false,
  };
};

const mergeSyncStats = (base, next) => ({
  processed: base.processed + next.processed,
  inserted: base.inserted + next.inserted,
  updated: base.updated + next.updated,
  skipped: base.skipped + next.skipped,
  valid_phone_count: base.valid_phone_count + next.valid_phone_count,
  invalid_phone_count: base.invalid_phone_count + next.invalid_phone_count,
  duplicate_phone_count: base.duplicate_phone_count + next.duplicate_phone_count,
  staged_count: base.staged_count + next.staged_count,
  approved_count: base.approved_count + next.approved_count,
  merged_count: base.merged_count + next.merged_count,
  errors: [...base.errors, ...next.errors],
});

const stageApiPage = async ({ config, page, limit = 30, search = "", start_date = "", end_date = "" }) => {
  const { customers, totalEntries, totalPages } = await fetchPancakeCustomersPage({
    shopId: config.shop_id,
    apiKey: config.api_key,
    apiUrl: config.api_url.trim().replace(/\/+$/, ""),
    page,
    limit,
    search,
  });
  const prepared = customers
    .map(extractCustomerIdentity)
    .filter((item) => {
      if (start_date && end_date && item.inserted_at) {
        const start = new Date(`${start_date}T00:00:00.000Z`);
        const end = new Date(`${end_date}T23:59:59.999Z`);
        return item.inserted_at >= start && item.inserted_at <= end;
      }
      return true;
    });
  const filteredOutCount = Math.max(0, customers.length - prepared.length);
  const stats = await stagePreparedCustomers(prepared, {
    approve: false,
    mirrorApproved: false,
    preserveApproval: true,
  });
  stats.skipped += filteredOutCount;
  return {
    customers,
    totalEntries,
    totalPages,
    stats,
  };
};

const syncCustomersV2 = async (targetPage = null, start_date = "", end_date = "") => {
  const config = await pancakeConfigRepository.getConfig();
  if (!config || !config.shop_id || !config.api_key) {
    throw new AppError("Pancake chua duoc cau hinh. Vui long cau hinh truoc khi dong bo.", 400);
  }
  let page = targetPage ? Number(targetPage) : 1;
  let totalPages = page;
  let hasMore = true;
  let aggregate = emptySyncStats();
  while (hasMore) {
    const { customers, totalPages: fetchedTotalPages, stats } = await stageApiPage({
      config,
      page,
      limit: 30,
      start_date,
      end_date,
    });
    totalPages = fetchedTotalPages;
    aggregate = mergeSyncStats(aggregate, stats);
    if (targetPage !== null) {
      hasMore = false;
    } else if (!customers.length || page >= totalPages) {
      hasMore = false;
    } else {
      page += 1;
    }
  }
  const totals = await pancakeCustomerRepository.getStats();
  return {
    success: true,
    ...aggregate,
    totalSynced: totals.totalSynced,
    has_more: targetPage !== null ? Number(targetPage) < totalPages : false,
  };
};

const buildTaskResponse = (task) => ({
  taskId: task.task_id,
  id: task.task_id,
  status: task.status,
  total_pages: Number(task.total_pages || 0),
  current_page: Number(task.current_page || 0),
  processed: Number(task.processed || 0),
  inserted: Number(task.inserted || 0),
  updated: Number(task.updated || 0),
  skipped: Number(task.skipped || 0),
  valid_phone_count: Number(task.valid_phone_count || 0),
  invalid_phone_count: Number(task.invalid_phone_count || 0),
  duplicate_phone_count: Number(task.duplicate_phone_count || 0),
  staged_count: Number(task.staged_count || 0),
  approved_count: Number(task.approved_count || 0),
  merged_count: Number(task.merged_count || 0),
  has_more: Boolean(task.has_more),
  errors: Array.isArray(task.error_log) ? task.error_log : [],
  last_checkpoint_at: task.last_checkpoint_at || null,
});

const runBackgroundSyncV2 = async (taskId) => {
  if (activeBackgroundRunners.has(taskId)) return;
  activeBackgroundRunners.add(taskId);
  try {
    const config = await pancakeConfigRepository.getConfig();
    if (!config || !config.shop_id || !config.api_key) {
      throw new Error("Pancake chua duoc cau hinh.");
    }
    let task = await pancakeSyncTaskRepository.findByTaskId(taskId);
    if (!task) return;
    let page = Math.max(1, Number(task.current_page || 0) + 1);
    let limitDate = null;
    if (task.filter_months && task.filter_months !== "all") {
      limitDate = new Date();
      limitDate.setMonth(limitDate.getMonth() - (Number(task.filter_months) || 12));
    }
    while (true) {
      task = await pancakeSyncTaskRepository.findByTaskId(taskId);
      if (!task) break;
      if (task.status === "paused" || task.status === "failed" || task.status === "completed") break;
      const { customers, totalPages } = await fetchPancakeCustomersPage({
        shopId: config.shop_id,
        apiKey: config.api_key,
        apiUrl: config.api_url.trim().replace(/\/+$/, ""),
        page,
        limit: 30,
      });
      const prepared = customers
        .map(extractCustomerIdentity)
        .filter((item) => {
          if (!limitDate) return true;
          const latestActivity = item.last_order_at || item.inserted_at;
          return latestActivity && latestActivity >= limitDate;
        });
      const stats = await stagePreparedCustomers(prepared, {
        approve: false,
        mirrorApproved: false,
        preserveApproval: true,
      });
      stats.skipped += Math.max(0, customers.length - prepared.length);
      await pancakeSyncTaskRepository.updateByTaskId(taskId, {
        status: "running",
        current_page: page,
        total_pages: totalPages,
        processed: Number(task.processed || 0) + stats.processed,
        inserted: Number(task.inserted || 0) + stats.inserted,
        updated: Number(task.updated || 0) + stats.updated,
        skipped: Number(task.skipped || 0) + stats.skipped,
        valid_phone_count: Number(task.valid_phone_count || 0) + stats.valid_phone_count,
        invalid_phone_count: Number(task.invalid_phone_count || 0) + stats.invalid_phone_count,
        duplicate_phone_count: Number(task.duplicate_phone_count || 0) + stats.duplicate_phone_count,
        staged_count: Number(task.staged_count || 0) + stats.staged_count,
        approved_count: Number(task.approved_count || 0) + stats.approved_count,
        merged_count: Number(task.merged_count || 0) + stats.merged_count,
        has_more: page < totalPages,
        last_checkpoint_at: new Date(),
        error_log: [...(Array.isArray(task.error_log) ? task.error_log : []), ...stats.errors],
      });
      if (!customers.length || page >= totalPages) break;
      page += 1;
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
    task = await pancakeSyncTaskRepository.findByTaskId(taskId);
    if (task && task.status === "running") {
      await pancakeSyncTaskRepository.updateByTaskId(taskId, {
        status: "completed",
        has_more: false,
        last_checkpoint_at: new Date(),
      });
    }
  } catch (err) {
    const task = await pancakeSyncTaskRepository.findByTaskId(taskId);
    await pancakeSyncTaskRepository.updateByTaskId(taskId, {
      status: "failed",
      has_more: false,
      error_log: [...(Array.isArray(task?.error_log) ? task.error_log : []), err.message],
      last_checkpoint_at: new Date(),
    }).catch(() => {});
  } finally {
    activeBackgroundRunners.delete(taskId);
  }
};

const startBackgroundSyncV2 = async (months) => {
  const config = await pancakeConfigRepository.getConfig();
  if (!config || !config.shop_id || !config.api_key) {
    throw new AppError("Pancake chua duoc cau hinh. Vui long cau hinh truoc khi dong bo.", 400);
  }
  const activeTask = await pancakeSyncTaskRepository.findLatestActive();
  if (activeTask) {
    return { task_id: activeTask.task_id };
  }
  const taskId = generateTaskId();
  await pancakeSyncTaskRepository.create({
    task_id: taskId,
    status: "running",
    filter_months: months || "12",
    current_page: 0,
    total_pages: 0,
    processed: 0,
    inserted: 0,
    updated: 0,
    skipped: 0,
    valid_phone_count: 0,
    invalid_phone_count: 0,
    duplicate_phone_count: 0,
    staged_count: 0,
    approved_count: 0,
    merged_count: 0,
    has_more: true,
    summary_stats: {},
    error_log: [],
  });
  runBackgroundSyncV2(taskId).catch(() => {});
  return { task_id: taskId };
};

const getSyncStatusV2 = async (taskId) => {
  const task = await pancakeSyncTaskRepository.findByTaskId(taskId);
  if (!task) throw new AppError("Khong tim thay tac vu dong bo", 404);
  return buildTaskResponse(task);
};

const getActiveSyncTaskV2 = async () => {
  const task = await pancakeSyncTaskRepository.findLatestActive();
  return task ? buildTaskResponse(task) : null;
};

const pauseSyncTaskV2 = async (taskId) => {
  const task = await pancakeSyncTaskRepository.updateByTaskId(taskId, { status: "paused", last_checkpoint_at: new Date() });
  if (!task) throw new AppError("Khong tim thay tac vu dong bo", 404);
  return buildTaskResponse(task);
};

const resumeSyncTaskV2 = async (taskId) => {
  const task = await pancakeSyncTaskRepository.updateByTaskId(taskId, { status: "running", has_more: true, last_checkpoint_at: new Date() });
  if (!task) throw new AppError("Khong tim thay tac vu dong bo", 404);
  runBackgroundSyncV2(taskId).catch(() => {});
  return buildTaskResponse(task);
};

const cancelSyncTaskV2 = async (taskId) => {
  const current = await pancakeSyncTaskRepository.findByTaskId(taskId);
  if (!current) throw new AppError("Khong tim thay tac vu dong bo", 404);
  const task = await pancakeSyncTaskRepository.updateByTaskId(taskId, {
    status: "failed",
    has_more: false,
    error_log: [...(Array.isArray(current.error_log) ? current.error_log : []), "Bi huy boi quan tri vien"],
    last_checkpoint_at: new Date(),
  });
  return buildTaskResponse(task);
};

const incrementalSyncV2 = async () => {
  const config = await pancakeConfigRepository.getConfig();
  if (!config || !config.shop_id || !config.api_key) return;
  for (const page of [1, 2, 3]) {
    try {
      const { customers } = await fetchPancakeCustomersPage({
        shopId: config.shop_id,
        apiKey: config.api_key,
        apiUrl: config.api_url.trim().replace(/\/+$/, ""),
        page,
        limit: 30,
      });
      if (!customers.length) break;
      await stagePreparedCustomers(customers.map(extractCustomerIdentity), {
        approve: false,
        mirrorApproved: false,
        preserveApproval: true,
      });
      if (customers.length < 30) break;
    } catch (_err) {
      break;
    }
  }
};

const deactivateInactiveCustomersV2 = async (months = 12) => {
  const { PancakeCustomer, CustomerMaster } = require("../models");
  const { Op } = require("sequelize");
  const limitDate = new Date();
  limitDate.setMonth(limitDate.getMonth() - months);
  const [affectedCount] = await PancakeCustomer.update(
    { is_active: false },
    {
      where: {
        is_active: true,
        [Op.or]: [
          { last_order_at: { [Op.lt]: limitDate } },
          { last_order_at: null },
        ],
      },
    },
  );
  await CustomerMaster.update(
    { is_active: false },
    {
      where: {
        source: { [Op.in]: ["PANCAKE", "MERGED"] },
        [Op.or]: [
          { last_order_at: { [Op.lt]: limitDate } },
          { last_order_at: null },
        ],
      },
    },
  ).catch(() => {});
  return affectedCount;
};

const initIntervalJobsV2 = async () => {
  console.log("Khoi chay cac tac vu dong bo Pancake dinh ky...");
  await pancakeSyncTaskRepository.markRunningAsPaused().catch(() => {});
  setInterval(() => {
    incrementalSyncV2().catch(err => console.error("Loi incremental sync:", err));
  }, 3600 * 1000);
  setInterval(() => {
    deactivateInactiveCustomersV2(12).catch(err => console.error("Loi deactive inactive khach hang:", err));
  }, 24 * 3600 * 1000);
};

module.exports = {
  getConfig,
  saveConfig,
  testConnection,
  previewCustomers: previewCustomersV2,
  syncSelectedCustomers: syncSelectedCustomersV2,
  syncCustomers: syncCustomersV2,
  startBackgroundSync: startBackgroundSyncV2,
  getSyncStatus: getSyncStatusV2,
  getActiveSyncTask: getActiveSyncTaskV2,
  pauseSyncTask: pauseSyncTaskV2,
  resumeSyncTask: resumeSyncTaskV2,
  cancelSyncTask: cancelSyncTaskV2,
  incrementalSync: incrementalSyncV2,
  deactivateInactiveCustomers: deactivateInactiveCustomersV2,
  initIntervalJobs: initIntervalJobsV2,
};
