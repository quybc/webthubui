const pancakeConfigRepository = require("../repositories/pancakeConfig.repository");
const pancakeCustomerRepository = require("../repositories/pancakeCustomer.repository");
const customerMasterService = require("./customerMaster.service");
const AppError = require("../utils/appError");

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

const formatPreviewDbRecord = (customer) => ({
  pancake_customer_id: customer.pancake_customer_id || "",
  full_name: customer.full_name || "",
  phone: customer.phone,
  email: customer.email || "",
  order_count: Number(customer.order_count) || 0,
  purchased_amount: Number(customer.purchased_amount) || 0,
  last_order_at: customer.last_order_at || null,
  inserted_at: customer.imported_at || null,
  is_existing: true,
  is_approved: true,
  source: customer.source,
  has_web_account: Boolean(customer.has_web_account),
  db_record: {
    id: customer.id,
    pancake_customer_id: customer.pancake_customer_id || "",
    full_name: customer.full_name || "",
    email: customer.email || "",
    order_count: Number(customer.order_count) || 0,
    purchased_amount: Number(customer.purchased_amount) || 0,
    last_order_at: customer.last_order_at || null,
    inserted_at: customer.imported_at || null,
    sync_at: customer.last_sync_at || null,
    is_approved: true,
  },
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

module.exports = {
  getConfig,
  saveConfig,
  testConnection,
  previewCustomers,
  syncSelectedCustomers,
  syncCustomers,
  startBackgroundSync,
  getSyncStatus,
  getActiveSyncTask,
  pauseSyncTask,
  resumeSyncTask,
  cancelSyncTask,
  incrementalSync,
  deactivateInactiveCustomers,
  initIntervalJobs,
};
