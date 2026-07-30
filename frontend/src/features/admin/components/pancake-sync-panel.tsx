"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { 
  RefreshCw, 
  Settings, 
  Save, 
  CheckCircle, 
  AlertTriangle, 
  Eye, 
  EyeOff, 
  Database,
  Terminal,
  Activity,
  Users,
  Check,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  UserPlus,
  Search,
  Filter,
  AlertCircle,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ShoppingBag,
  DollarSign,
  Calendar,
  FileText,
  Play,
  Pause,
  XCircle
} from "lucide-react";
import { 
  getPancakeConfig, 
  savePancakeConfig, 
  testPancakeConnection, 
  previewPancakeCustomers,
  syncSelectedPancakeCustomers,
  syncPancakeCustomers,
  listCustomerMasters,
  inviteCustomerMasterActivation,
  CustomerMasterItem,
  PancakeConfigData,
  PancakePreviewCustomer
} from "../api/admin.api";
import PancakeProductSyncPanel from "./pancake-product-sync-panel";

type SortKey = "order_count" | "purchased_amount" | "last_order_at" | "inserted_at";
type SortOrder = "asc" | "desc";

export default function PancakeSyncPanel() {
  const qc = useQueryClient();
  const [shopId, setShopId] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [apiUrl, setApiUrl] = useState("https://pos.pages.fm/api/v1");
  const [showApiKey, setShowApiKey] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  
  // Preview and Approval States
  const [previewPage, setPreviewPage] = useState(1);
  const [previewLimit, setPreviewLimit] = useState(30); // Default 30 customers per page
  const [searchInput, setSearchInput] = useState("");
  const [previewSearch, setPreviewSearch] = useState("");
  const [previewEnabled, setPreviewEnabled] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isLimitDropdownOpen, setIsLimitDropdownOpen] = useState(false);
  
  // Sorting states
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");
  
  // Date range states
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  
  // Duplicate filter states
  const [statusFilter, setStatusFilter] = useState<"all" | "new" | "existing" | "duplicate_list">("all");
  const [approvalFilter, setApprovalFilter] = useState<"all" | "draft" | "approved" | "invalid_phone" | "duplicate_candidate">("all");
  
  // Nguồn dữ liệu (Source: api / db)
  const [source, setSource] = useState<"api" | "db" | "master">("api");
  
  // Lọc hoạt động/ngừng hoạt động
  const [isActiveFilter, setIsActiveFilter] = useState<string>("true");
  const [activationFilter, setActivationFilter] = useState<"all" | "synced_only" | "invited" | "activated">("all");
  
  // Trạng thái đồng bộ nền
  const [backgroundSyncTaskId, setBackgroundSyncTaskId] = useState<string | null>(null);
  const [backgroundSyncStatus, setBackgroundSyncStatus] = useState<any | null>(null);
  const [backgroundSyncMonths, setBackgroundSyncMonths] = useState<string>("12");
  const [activeTab, setActiveTab] = useState<"overview" | "config" | "sync" | "customers" | "products">("overview");
  const [isSyncConfirmOpen, setIsSyncConfirmOpen] = useState(false);

  // Tự động kiểm tra và khôi phục task đang chạy ngầm khi tải trang
  useEffect(() => {
    const checkActiveTask = async () => {
      try {
        const { getActivePancakeSyncTask } = await import("../api/admin.api");
        const activeTask = await getActivePancakeSyncTask();
        if (activeTask && activeTask.taskId) {
          setBackgroundSyncTaskId(activeTask.taskId);
          setBackgroundSyncStatus(activeTask);
        }
      } catch (err) {
        console.error("Lỗi khi kiểm tra active task:", err);
      }
    };
    checkActiveTask();
  }, []);

  // Polling background sync status
  useEffect(() => {
    if (!backgroundSyncTaskId) return;

    let isSubscribed = true;
    const interval = setInterval(async () => {
      try {
        const { getPancakeSyncStatus } = await import("../api/admin.api");
        const status = await getPancakeSyncStatus(backgroundSyncTaskId);
        if (!isSubscribed) return;

        setBackgroundSyncStatus(status);

        if (status.status === "completed") {
          clearInterval(interval);
          setBackgroundSyncTaskId(null);
          setSyncLogs(prev => [
            `[${new Date().toLocaleTimeString()}] ĐỒNG BỘ NỀN HOÀN THÀNH: Đã xử lý ${status.processed}, Thêm mới ${status.inserted}, Cập nhật ${status.updated}, Bỏ qua ${status.skipped}`,
            ...prev
          ]);
          alert(`Đồng bộ nền thành công! Đã xử lý: ${status.processed}, Thêm mới: ${status.inserted}, Cập nhật: ${status.updated}`);
          refetchPreview();
          qc.invalidateQueries({ queryKey: ["admin-user-stats"] });
        } else if (status.status === "failed") {
          clearInterval(interval);
          setBackgroundSyncTaskId(null);
          setSyncLogs(prev => [
            `[LỖI ĐỒNG BỘ NỀN] Thất bại: ${status.errors.join(", ")}`,
            ...prev
          ]);
          alert(`Đồng bộ nền thất bại: ${status.errors.join(", ")}`);
        }
      } catch (err: any) {
        console.error("Lỗi khi kiểm tra trạng thái đồng bộ nền:", err);
      }
    }, 2500);

    return () => {
      isSubscribed = false;
      clearInterval(interval);
    };
  }, [backgroundSyncTaskId]);

  const handleStartBackgroundSync = async () => {
    if (!currentConfig || !currentConfig.shop_id || !currentConfig.api_key) {
      alert("Vui lòng cấu hình và lưu thông tin trước khi đồng bộ!");
      return;
    }

    const limitLabel = backgroundSyncMonths === "all" ? "Tất cả thời gian" : `${backgroundSyncMonths} tháng gần đây`;
    if (window.confirm(`Bạn có chắc chắn muốn bắt đầu đồng bộ nền khách hàng từ Pancake có phát sinh đơn trong vòng ${limitLabel}?`)) {
      try {
        const { startPancakeBackgroundSync } = await import("../api/admin.api");
        setSyncLogs(prev => [`[${new Date().toLocaleTimeString()}] Bắt đầu yêu cầu đồng bộ nền (Lọc đơn gần nhất: ${limitLabel})...`, ...prev]);
        const res = await startPancakeBackgroundSync(backgroundSyncMonths);
        setBackgroundSyncTaskId(res.task_id);
        setBackgroundSyncStatus({
          status: "running",
          current_page: 0,
          total_pages: 0,
          processed: 0,
          inserted: 0,
          updated: 0,
          skipped: 0,
          errors: [],
        });
      } catch (err: any) {
        alert(`Không thể bắt đầu đồng bộ nền: ${err.message}`);
      }
    }
  };

  const handlePauseBackgroundSync = async () => {
    if (!backgroundSyncTaskId) return;
    try {
      const { pausePancakeSyncTask } = await import("../api/admin.api");
      const updatedTask = await pausePancakeSyncTask(backgroundSyncTaskId);
      setBackgroundSyncStatus(updatedTask);
      setSyncLogs(prev => [`[${new Date().toLocaleTimeString()}] Tác vụ đồng bộ nền đã được TẠM DỪNG.`, ...prev]);
    } catch (err: any) {
      alert(`Không thể tạm dừng: ${err.message}`);
    }
  };

  const handleResumeBackgroundSync = async () => {
    if (!backgroundSyncTaskId) return;
    try {
      const { resumePancakeSyncTask } = await import("../api/admin.api");
      const updatedTask = await resumePancakeSyncTask(backgroundSyncTaskId);
      setBackgroundSyncStatus(updatedTask);
      setSyncLogs(prev => [`[${new Date().toLocaleTimeString()}] Tác vụ đồng bộ nền đã được TIẾP TỤC CHẠY.`, ...prev]);
    } catch (err: any) {
      alert(`Không thể tiếp tục: ${err.message}`);
    }
  };

  const handleCancelBackgroundSync = async () => {
    if (!backgroundSyncTaskId) return;
    if (window.confirm("Bạn có chắc chắn muốn HỦY HOÀN TOÀN tác vụ đồng bộ nền này không?")) {
      try {
        const { cancelPancakeSyncTask } = await import("../api/admin.api");
        const updatedTask = await cancelPancakeSyncTask(backgroundSyncTaskId);
        setBackgroundSyncStatus(updatedTask);
        setBackgroundSyncTaskId(null);
        setSyncLogs(prev => [`[${new Date().toLocaleTimeString()}] Tác vụ đồng bộ nền đã bị HỦY BỎ.`, ...prev]);
        alert("Đã hủy tác vụ thành công.");
      } catch (err: any) {
        alert(`Không thể hủy tác vụ: ${err.message}`);
      }
    }
  };
  
  // Batch sync states
  const [isSyncingAll, setIsSyncingAll] = useState(false);
  const [syncAllPage, setSyncAllPage] = useState(0);
  const [syncAllTotal, setSyncAllTotal] = useState(0);
  const [syncAccumStats, setSyncAccumStats] = useState({ processed: 0, inserted: 0, updated: 0 });
  const cancelSyncRef = useRef(false);

  const [syncLogs, setSyncLogs] = useState<string[]>([]);
  const [syncStats, setSyncStats] = useState<{
    processed: number;
    inserted: number;
    updated: number;
    totalSynced: number;
  } | null>(null);

  // Fetch current config
  const { data: currentConfig, isLoading: isLoadingConfig } = useQuery({
    queryKey: ["pancake-config"],
    queryFn: getPancakeConfig,
  });

  useEffect(() => {
    if (currentConfig) {
      setShopId(currentConfig.shop_id || "");
      setApiKey(currentConfig.api_key || "");
      setApiUrl(currentConfig.api_url || "https://pos.pages.fm/api/v1");
    }
  }, [currentConfig]);

  // Fetch preview customers list (paginated, filtered)
  const { 
    data: previewData, 
    isFetching: isFetchingPreview, 
    error: previewError, 
    refetch: refetchPreview 
  } = useQuery({
    queryKey: ["pancake-preview", previewPage, previewLimit, previewSearch, sortKey, sortOrder, source, startDate, endDate, isActiveFilter, approvalFilter],
    queryFn: () => previewPancakeCustomers(previewPage, previewLimit, previewSearch, sortKey, sortOrder, source, startDate, endDate, isActiveFilter, approvalFilter),
    enabled: previewEnabled,
  });

  const {
    data: customerMasterData,
    isFetching: isFetchingCustomerMasters,
    error: customerMasterError,
    refetch: refetchCustomerMasters,
  } = useQuery({
    queryKey: ["customer-masters-preview", previewPage, previewLimit, previewSearch, isActiveFilter, activationFilter],
    queryFn: () =>
      listCustomerMasters({
        page: previewPage,
        limit: previewLimit,
        search: previewSearch,
        is_active: isActiveFilter,
        activation_status: activationFilter,
      }),
    enabled: previewEnabled && source === "master",
  });

  // Calculate duplicate phone number counts inside the current loaded list
  const phoneCounts = useMemo(() => {
    const counts = new Map<string, number>();
    if (previewData?.customers) {
      previewData.customers.forEach(c => {
        const p = c.phone?.trim();
        if (p) {
          counts.set(p, (counts.get(p) || 0) + 1);
        }
      });
    }
    return counts;
  }, [previewData]);

  // Filter preview data by selected status (all / new / existing / duplicate in list)
  const filteredCustomers = useMemo(() => {
    if (!previewData?.customers) return [];
    return previewData.customers.filter(c => {
      const p = c.phone?.trim();
      const isDupInList = p ? (phoneCounts.get(p) || 0) > 1 : false;

      if (statusFilter === "new") {
        return !c.is_existing && !isDupInList;
      }
      if (statusFilter === "existing") {
        return c.is_existing;
      }
      if (statusFilter === "duplicate_list") {
        return isDupInList;
      }
      return true;
    });
  }, [previewData, statusFilter, phoneCounts]);

  // Apply client-side sorting/ranking based on active metric
  const sortedCustomers = useMemo(() => {
    const list = [...filteredCustomers];
    if (sortKey) {
      list.sort((a, b) => {
        let valA: any = a[sortKey];
        let valB: any = b[sortKey];

        if (sortKey === "last_order_at") {
          valA = valA ? new Date(valA).getTime() : 0;
          valB = valB ? new Date(valB).getTime() : 0;
        } else {
          valA = Number(valA) || 0;
          valB = Number(valB) || 0;
        }

        if (valA < valB) return sortOrder === "asc" ? -1 : 1;
        if (valA > valB) return sortOrder === "asc" ? 1 : -1;
        return 0;
      });
    }
    return list;
  }, [filteredCustomers, sortKey, sortOrder]);

  const masterCustomers = useMemo<PancakePreviewCustomer[]>(() => {
    const items = customerMasterData?.items || [];
    const mapped = items.map((item: CustomerMasterItem) => ({
      pancake_customer_id: `master:${item.id}`,
      full_name: item.full_name || "",
      phone: item.phone || "",
      phone_normalized: item.phone_normalized || "",
      email: item.email || "",
      order_count: item.order_count || 0,
      purchased_amount: item.purchased_amount || 0,
      last_order_at: item.last_order_at || null,
      inserted_at: item.imported_at || null,
      is_existing: true,
      is_approved: item.has_web_account,
      sync_status: (item.has_web_account ? "merged" : "approved") as PancakePreviewCustomer["sync_status"],
      sync_note: item.activation_status || null,
      db_record: {
        id: item.id,
        pancake_customer_id: item.pancake_customer_id || `CM-${item.id}`,
        full_name: item.full_name || "",
        phone: item.phone || "",
        phone_normalized: item.phone_normalized || "",
        email: item.email || "",
        order_count: item.order_count || 0,
        purchased_amount: item.purchased_amount || 0,
        last_order_at: item.last_order_at || null,
        inserted_at: item.imported_at || null,
        sync_at: item.last_sync_at || "",
        is_approved: item.has_web_account,
        sync_status: item.activation_status || "synced_only",
        sync_note: item.activated_at || item.activation_invited_at || null,
      },
    }));

    if (!sortKey) return mapped;
    return [...mapped].sort((a, b) => {
      let valA: number = 0;
      let valB: number = 0;
      if (sortKey === "last_order_at" || sortKey === "inserted_at") {
        valA = a[sortKey] ? new Date(a[sortKey] as string).getTime() : 0;
        valB = b[sortKey] ? new Date(b[sortKey] as string).getTime() : 0;
      } else {
        valA = Number(a[sortKey]) || 0;
        valB = Number(b[sortKey]) || 0;
      }
      return sortOrder === "asc" ? valA - valB : valB - valA;
    });
  }, [customerMasterData, sortKey, sortOrder]);

  const displayCustomers = source === "master" ? masterCustomers : sortedCustomers;
  const isFetchingActiveSource = source === "master" ? isFetchingCustomerMasters : isFetchingPreview;
  const hasLoadedSourceData = source === "master" ? Boolean(customerMasterData) : Boolean(previewData);
  const activeSourceError = source === "master" ? customerMasterError : previewError;
  const refetchActiveSource = () => {
    if (source === "master") {
      refetchActiveSource();
    } else {
      refetchPreview();
    }
  };

  // Automatically reset selected IDs on query state or filter change
  useEffect(() => {
    setSelectedIds(new Set());
  }, [previewPage, previewLimit, previewSearch, statusFilter, source, approvalFilter, activationFilter]);

  // Save Config Mutation
  const saveConfigMutation = useMutation({
    mutationFn: (data: PancakeConfigData) => savePancakeConfig(data),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["pancake-config"] });
      setSyncLogs(prev => [`[${new Date().toLocaleTimeString()}] Lưu cấu hình thành công.`, ...prev]);
      alert("Đã lưu cấu hình Pancake thành công!");
    },
    onError: (error: any) => {
      setSyncLogs(prev => [`[${new Date().toLocaleTimeString()}] Lỗi lưu cấu hình: ${error?.message || error}`, ...prev]);
      alert(`Lỗi khi lưu cấu hình: ${error?.message || error}`);
    }
  });

  // Test Connection Mutation
  const testConnectionMutation = useMutation({
    mutationFn: (data: PancakeConfigData) => testPancakeConnection(data),
    onSuccess: (data) => {
      setTestResult({ success: true, message: data.message });
      setSyncLogs(prev => [`[${new Date().toLocaleTimeString()}] Kiểm tra kết nối: ${data.message}`, ...prev]);
    },
    onError: (error: any) => {
      setTestResult({ success: false, message: error?.message || "Không thể kết nối đến API Pancake" });
      setSyncLogs(prev => [`[${new Date().toLocaleTimeString()}] Kiểm tra kết nối thất bại: ${error?.message || error}`, ...prev]);
    }
  });

  // Sync Approved Customers Mutation (Step 2 approval sync)
  const syncSelectedMutation = useMutation({
    mutationFn: (list: PancakePreviewCustomer[]) => syncSelectedPancakeCustomers(list),
    onSuccess: (data) => {
      setSyncStats({
        processed: data.processed,
        inserted: data.inserted,
        updated: data.updated,
        totalSynced: data.totalSynced
      });

      const newLogs = [
        `[${new Date().toLocaleTimeString()}] --- HOÀN THÀNH ĐỒNG BỘ ĐÃ PHÊ DUYỆT ---`,
        `[${new Date().toLocaleTimeString()}] Tổng số trong hệ thống: ${data.totalSynced}`,
        `[${new Date().toLocaleTimeString()}] Đã thêm mới: ${data.inserted}`,
        `[${new Date().toLocaleTimeString()}] Đã cập nhật: ${data.updated}`,
        ...data.errors.map(err => `[LỖI] ${err}`),
        `[${new Date().toLocaleTimeString()}] --- BẮT ĐẦU ĐỒNG BỘ ${data.processed} KHÁCH HÀNG ---`,
      ];
      setSyncLogs(prev => [...newLogs, ...prev]);

      refetchPreview();
      setSelectedIds(new Set());
      qc.invalidateQueries({ queryKey: ["admin-user-stats"] });
    },
    onError: (error: any) => {
      setSyncLogs(prev => [
        `[${new Date().toLocaleTimeString()}] Đồng bộ thất bại: ${error?.message || error}`, 
        ...prev
      ]);
      alert(`Đồng bộ thất bại: ${error?.message || error}`);
    }
  });

  // Sync All Mutation (loops all pages on backend)
  const syncAllMutation = useMutation({
    mutationFn: (page?: number) => syncPancakeCustomers(page, startDate, endDate),
    onSuccess: (data) => {
      setSyncStats({
        processed: data.processed,
        inserted: data.inserted,
        updated: data.updated,
        totalSynced: data.totalSynced
      });

      const newLogs = [
        `[${new Date().toLocaleTimeString()}] --- HOÀN THÀNH ĐỒNG BỘ TOÀN BỘ HỆ THỐNG ---`,
        `[${new Date().toLocaleTimeString()}] Tổng số khách hàng hiện tại trong DB: ${data.totalSynced}`,
        `[${new Date().toLocaleTimeString()}] Đã cập nhật: ${data.updated} khách hàng`,
        `[${new Date().toLocaleTimeString()}] Đã thêm mới: ${data.inserted} khách hàng`,
        `[${new Date().toLocaleTimeString()}] Đã quét và xử lý thành công: ${data.processed} khách hàng`,
        ...data.errors.map(err => `[LỖI] ${err}`),
        `[${new Date().toLocaleTimeString()}] --- BẮT ĐẦU ĐỒNG BỘ HÀNG LOẠT ---`,
      ];
      setSyncLogs(prev => [...newLogs, ...prev]);

      if (previewEnabled) {
        refetchPreview();
      }
      qc.invalidateQueries({ queryKey: ["admin-user-stats"] });
      alert(`Đã đồng bộ xong! Thêm mới: ${data.inserted}, Cập nhật: ${data.updated}`);
    },
    onError: (error: any) => {
      setSyncLogs(prev => [
        `[${new Date().toLocaleTimeString()}] Đồng bộ hàng loạt thất bại: ${error?.message || error}`, 
        ...prev
      ]);
      alert(`Đồng bộ hàng loạt thất bại: ${error?.message || error}`);
    }
  });

  const inviteActivationMutation = useMutation({
    mutationFn: (ids: number[]) => inviteCustomerMasterActivation(ids),
    onSuccess: (data) => {
      setSyncLogs(prev => [
        `[${new Date().toLocaleTimeString()}] Đã gửi mời kích hoạt: thành công ${data.success_count}, thất bại ${data.fail_count}`,
        ...prev,
      ]);
      alert(`Đã xử lý lời mời kích hoạt. Thành công: ${data.success_count}, thất bại: ${data.fail_count}`);
      refetchCustomerMasters();
      setSelectedIds(new Set());
    },
    onError: (error: any) => {
      setSyncLogs(prev => [`[${new Date().toLocaleTimeString()}] Gửi mời kích hoạt thất bại: ${error?.message || error}`, ...prev]);
      alert(`Gửi mời kích hoạt thất bại: ${error?.message || error}`);
    },
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopId.trim() || !apiKey.trim() || !apiUrl.trim()) {
      alert("Vui lòng điền đầy đủ thông tin cấu hình");
      return;
    }
    saveConfigMutation.mutate({
      shop_id: shopId.trim(),
      api_key: apiKey.trim(),
      api_url: apiUrl.trim()
    });
  };

  const handleTestConnection = () => {
    if (!shopId.trim() || !apiKey.trim() || !apiUrl.trim()) {
      alert("Vui lòng nhập Shop ID và API Key trước khi test");
      return;
    }
    setTestResult(null);
    testConnectionMutation.mutate({
      shop_id: shopId.trim(),
      api_key: apiKey.trim(),
      api_url: apiUrl.trim()
    });
  };

  // Sort Handler
  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortOrder(prev => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortOrder("desc");
    }
  };

  // Toggle Selection
  const toggleRow = (pancakeId: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(pancakeId)) {
        next.delete(pancakeId);
      } else {
        next.add(pancakeId);
      }
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (displayCustomers.length === 0) return;
    
    const selectableCustomers = source === "db"
      ? displayCustomers.filter(c => !c.is_approved && c.sync_status !== "invalid_phone" && c.sync_status !== "duplicate_candidate")
      : source === "master"
        ? displayCustomers.filter(c => c.db_record?.sync_status !== "activated" && !c.is_approved)
        : displayCustomers;
      
    if (selectableCustomers.length === 0) return;

    const allSelected = selectableCustomers.every(c => selectedIds.has(c.pancake_customer_id));
    
    setSelectedIds(prev => {
      const next = new Set(prev);
      selectableCustomers.forEach(c => {
        if (allSelected) {
          next.delete(c.pancake_customer_id);
        } else {
          next.add(c.pancake_customer_id);
        }
      });
      return next;
    });
  };

  // Select only new customers
  const selectOnlyNew = () => {
    const next = new Set(selectedIds);
    displayCustomers.forEach(c => {
      const p = c.phone?.trim();
      const isDupInList = p ? (phoneCounts.get(p) || 0) > 1 : false;
      if (!c.is_existing && !isDupInList) {
        next.add(c.pancake_customer_id);
      }
    });
    setSelectedIds(next);
  };

  // Deselect duplicate phone numbers
  const deselectDuplicates = () => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      displayCustomers.forEach(c => {
        const p = c.phone?.trim();
        const isDupInList = p ? (phoneCounts.get(p) || 0) > 1 : false;
        if (isDupInList || c.is_existing) {
          next.delete(c.pancake_customer_id);
        }
      });
      return next;
    });
  };

  const handleLoadPreview = () => {
    if (source === "api" && (!currentConfig || !currentConfig.shop_id || !currentConfig.api_key)) {
      alert("Vui lòng cấu hình và lưu thông tin trước khi xem trước danh sách!");
      return;
    }
    setPreviewEnabled(true);
    setPreviewPage(1);
    setTimeout(() => {
      refetchActiveSource();
    }, 50);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!previewEnabled) {
      setPreviewEnabled(true);
    }
    setPreviewPage(1);
    setPreviewSearch(searchInput);
  };

  const handleSyncSelected = () => {
    if (selectedIds.size === 0 || !previewData?.customers) {
      alert("Vui lòng chọn ít nhất một khách hàng để đồng bộ!");
      return;
    }

    const selectedList = previewData.customers.filter(c => 
      selectedIds.has(c.pancake_customer_id)
    );

    if (window.confirm(`Bạn có chắc chắn muốn phê duyệt và đồng bộ ${selectedList.length} khách hàng đã chọn?`)) {
      syncSelectedMutation.mutate(selectedList);
    }
  };

  const handleInviteActivation = () => {
    const ids = Array.from(selectedIds)
      .map((value) => Number(String(value).replace("master:", "")))
      .filter(Boolean);
    if (!ids.length) {
      alert("Vui lòng chọn ít nhất một khách hàng để gửi lời mời kích hoạt!");
      return;
    }
    if (window.confirm(`Gửi OTP kích hoạt qua Zalo cho ${ids.length} khách hàng đã chọn?`)) {
      inviteActivationMutation.mutate(ids);
    }
  };

  const runSyncBatch = async (currentPage: number, totalPages: number, accum = { processed: 0, inserted: 0, updated: 0 }) => {
    if (cancelSyncRef.current) {
      setIsSyncingAll(false);
      setSyncLogs(prev => [`[${new Date().toLocaleTimeString()}] --- ĐÃ HỦY ĐỒNG BỘ THEO YÊU CẦU ---`, ...prev]);
      alert(`Đã hủy tiến trình đồng bộ! Đã tải: ${accum.processed} khách hàng.`);
      refetchPreview();
      qc.invalidateQueries({ queryKey: ["admin-user-stats"] });
      return;
    }

    if (currentPage > totalPages) {
      setIsSyncingAll(false);
      setSyncStats({
        processed: accum.processed,
        inserted: accum.inserted,
        updated: accum.updated,
        totalSynced: accum.processed // Temporary local value
      });
      setSyncLogs(prev => [
        `[${new Date().toLocaleTimeString()}] --- HOÀN THÀNH ĐỒNG BỘ TOÀN BỘ HỆ THỐNG ---`,
        `[${new Date().toLocaleTimeString()}] Tổng số xử lý: ${accum.processed} khách hàng`,
        `[${new Date().toLocaleTimeString()}] Đã thêm mới: ${accum.inserted}`,
        `[${new Date().toLocaleTimeString()}] Đã cập nhật: ${accum.updated}`,
        ...prev
      ]);
      alert(`Đã đồng bộ thành công toàn bộ ${accum.processed} khách hàng! Thêm mới: ${accum.inserted}, Cập nhật: ${accum.updated}`);
      refetchPreview();
      qc.invalidateQueries({ queryKey: ["admin-user-stats"] });
      return;
    }

    setSyncAllPage(currentPage);
    try {
      const data = await syncPancakeCustomers(currentPage, startDate, endDate);
      const nextAccum = {
        processed: accum.processed + data.processed,
        inserted: accum.inserted + data.inserted,
        updated: accum.updated + data.updated
      };
      setSyncAccumStats(nextAccum);
      setSyncLogs(prev => [
        `[${new Date().toLocaleTimeString()}] Đồng bộ trang ${currentPage}/${totalPages}: Xử lý ${data.processed}, Thêm mới ${data.inserted}, Cập nhật ${data.updated}`,
        ...prev
      ]);

      // If backend finished scanning because of early break or end of pages
      if (data.has_more === false) {
        setIsSyncingAll(false);
        setSyncStats({
          processed: nextAccum.processed,
          inserted: nextAccum.inserted,
          updated: nextAccum.updated,
          totalSynced: data.totalSynced
        });
        setSyncLogs(prev => [
          `[${new Date().toLocaleTimeString()}] --- HOÀN THÀNH ĐỒNG BỘ TOÀN BỘ HỆ THỐNG ---`,
          `[${new Date().toLocaleTimeString()}] Tổng số xử lý: ${nextAccum.processed} khách hàng`,
          `[${new Date().toLocaleTimeString()}] Đã thêm mới: ${nextAccum.inserted}`,
          `[${new Date().toLocaleTimeString()}] Đã cập nhật: ${nextAccum.updated}`,
          ...prev
        ]);
        alert(`Đã hoàn thành đồng bộ! Xử lý: ${nextAccum.processed}, Thêm mới: ${nextAccum.inserted}, Cập nhật: ${nextAccum.updated}`);
        refetchPreview();
        qc.invalidateQueries({ queryKey: ["admin-user-stats"] });
        return;
      }

      // Loop page-by-page
      setTimeout(() => {
        runSyncBatch(currentPage + 1, totalPages, nextAccum);
      }, 50);
    } catch (err: any) {
      setSyncLogs(prev => [
        `[LỖI] Lỗi đồng bộ trang ${currentPage}/${totalPages}: ${err?.message || err}`,
        ...prev
      ]);
      const nextAccum = { ...accum };
      setTimeout(() => {
        runSyncBatch(currentPage + 1, totalPages, nextAccum);
      }, 50);
    }
  };

  const handleSyncAllNow = () => {
    if (!currentConfig || !currentConfig.shop_id || !currentConfig.api_key) {
      alert("Vui lòng lưu cấu hình hợp lệ trước khi thực hiện đồng bộ!");
      return;
    }
    const totalPages = previewData?.total_pages || 1;
    
    let confirmMsg = `Bạn có chắc chắn muốn đồng bộ cuốn chiếu toàn bộ hệ thống gồm ${totalPages} trang (${totalPages * 30} khách hàng) từ Pancake?`;
    if (startDate && endDate) {
      confirmMsg = `Bạn có chắc chắn muốn đồng bộ khách hàng từ ngày ${startDate} đến ngày ${endDate}? Tiến trình sẽ quét từ trang 1 và tự động dừng khi quét hết khoảng ngày này.`;
    }
    
    if (window.confirm(confirmMsg)) {
      cancelSyncRef.current = false;
      setIsSyncingAll(true);
      setSyncAllPage(0);
      setSyncAllTotal(totalPages);
      setSyncAccumStats({ processed: 0, inserted: 0, updated: 0 });
      setSyncStats(null);
      setSyncLogs(prev => [`[${new Date().toLocaleTimeString()}] Bắt đầu tiến trình đồng bộ cuốn chiếu toàn bộ...`, ...prev]);
      runSyncBatch(1, totalPages);
    }
  };

  // Format Helper
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("vi-VN", {
      style: "currency",
      currency: "VND",
      minimumFractionDigits: 0
    }).format(val);
  };

  const formatLastPurchase = (val: string | null) => {
    if (!val) return "Chưa mua";
    const date = new Date(val);
    const timeStr = date.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
    const dateStr = date.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
    return `${timeStr} ${dateStr}`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1f3f38] dark:text-emerald-400 flex items-center gap-2">
            <RefreshCw className="h-6 w-6 text-[#1f6a52] shrink-0" />
            Đồng bộ Khách hàng Pancake
          </h1>
          <p className="text-sm text-slate-500">
            Đồng bộ hóa đơn hàng, chi tiêu, lần mua cuối để xếp hạng khách hàng VIP và cấu hình tài khoản kết nối Pancake CRM.
          </p>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 gap-1 mb-6 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab("overview")}
          className={`flex items-center gap-2 px-5 py-3 text-sm font-bold border-b-2 transition-all ${
            activeTab === "overview"
              ? "border-[#1f6a52] text-[#1f6a52] dark:border-emerald-400 dark:text-emerald-400"
              : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300 dark:text-slate-400 dark:hover:text-slate-200"
          }`}
        >
          <Activity className="h-4 w-4" />
          Tổng quan
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("sync")}
          className={`flex items-center gap-2 px-5 py-3 text-sm font-bold border-b-2 transition-all ${
            activeTab === "sync"
              ? "border-[#1f6a52] text-[#1f6a52] dark:border-emerald-400 dark:text-emerald-400"
              : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300 dark:text-slate-400 dark:hover:text-slate-200"
          }`}
        >
          <RefreshCw className="h-4 w-4" />
          Tiến trình đồng bộ (Sync Manager)
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab("customers");
            if (!previewEnabled) setPreviewEnabled(true);
          }}
          className={`flex items-center gap-2 px-5 py-3 text-sm font-bold border-b-2 transition-all ${
            activeTab === "customers"
              ? "border-[#1f6a52] text-[#1f6a52] dark:border-emerald-400 dark:text-emerald-400"
              : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300 dark:text-slate-400 dark:hover:text-slate-200"
          }`}
        >
          <Users className="h-4 w-4" />
          Khách hàng đã đồng bộ ({previewData?.totalSyncedInDb || 0})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("products")}
          className={`flex items-center gap-2 px-5 py-3 text-sm font-bold border-b-2 transition-all ${
            activeTab === "products"
              ? "border-[#1f6a52] text-[#1f6a52] dark:border-emerald-400 dark:text-emerald-400"
              : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300 dark:text-slate-400 dark:hover:text-slate-200"
          }`}
        >
          <ShoppingBag className="h-4 w-4" />
          Sản phẩm
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("config")}
          className={`flex items-center gap-2 px-5 py-3 text-sm font-bold border-b-2 transition-all ${
            activeTab === "config"
              ? "border-[#1f6a52] text-[#1f6a52] dark:border-emerald-400 dark:text-emerald-400"
              : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300 dark:text-slate-400 dark:hover:text-slate-200"
          }`}
        >
          <Settings className="h-4 w-4" />
          Cấu hình kết nối (Connection)
        </button>
      </div>

      {/* Tab Content: Cấu hình */}
      {activeTab === "overview" && (
        <div className="grid gap-4 md:grid-cols-2">
          <button
            type="button"
            onClick={() => setActiveTab("sync")}
            className="rounded-lg border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-[#1f6a52] hover:bg-emerald-50/30"
          >
            <div className="flex items-center gap-3">
              <Users className="h-6 w-6 text-[#1f6a52]" />
              <div>
                <h2 className="text-lg font-black text-[#1f3f38]">Đồng bộ khách hàng</h2>
                <p className="mt-1 text-sm text-slate-500">Import khách hàng, chi tiêu, đơn hàng và trạng thái kích hoạt.</p>
              </div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("products")}
            className="rounded-lg border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-[#1f6a52] hover:bg-emerald-50/30"
          >
            <div className="flex items-center gap-3">
              <ShoppingBag className="h-6 w-6 text-[#1f6a52]" />
              <div>
                <h2 className="text-lg font-black text-[#1f3f38]">Đồng bộ sản phẩm</h2>
                <p className="mt-1 text-sm text-slate-500">Kéo sản phẩm Pancake vào staging, map danh mục và duyệt xuất bản.</p>
              </div>
            </div>
          </button>
        </div>
      )}

      {activeTab === "products" && <PancakeProductSyncPanel />}

      {activeTab === "config" && (
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3 mb-4 dark:border-slate-800">
              <Settings className="h-5 w-5 text-[#1f6a52]" />
              <h2 className="text-lg font-bold text-[#1f3f38] dark:text-emerald-400">
                Cấu hình tài khoản Pancake
              </h2>
            </div>

            {isLoadingConfig ? (
              <div className="flex items-center justify-center py-10">
                <RefreshCw className="h-8 w-8 animate-spin text-[#1f6a52]" />
                <span className="ml-3 text-sm text-slate-500">Đang tải cấu hình...</span>
              </div>
            ) : (
              <form onSubmit={handleSave} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                    API URL Pancake
                  </label>
                  <input
                    type="text"
                    required
                    value={apiUrl}
                    onChange={(e) => setApiUrl(e.target.value)}
                    placeholder="https://pos.pages.fm/api/v1"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1f6a52] focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Đường dẫn API nền tảng Pancake của bạn. Mặc định là https://pos.pages.fm/api/v1
                  </p>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                      Pancake Shop ID
                    </label>
                    <input
                      type="text"
                      required
                      value={shopId}
                      onChange={(e) => setShopId(e.target.value)}
                      placeholder="Nhập ID cửa hàng (Ví dụ: 1943020104)"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1f6a52] focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                      Pancake API Key
                    </label>
                    <div className="relative">
                      <input
                        type={showApiKey ? "text" : "password"}
                        required
                        value={apiKey}
                        onChange={(e) => setApiKey(e.target.value)}
                        placeholder="Nhập API Key kết nối"
                        className="w-full rounded-lg border border-slate-200 pl-3 pr-10 py-2 text-sm focus:border-[#1f6a52] focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowApiKey(!showApiKey)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#1f6a52]"
                      >
                        {showApiKey ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Connection Test Results */}
                {testResult && (
                  <div className={`flex items-start gap-3 rounded-xl p-3 border ${
                    testResult.success 
                      ? "bg-emerald-50 border-emerald-100 text-emerald-800 dark:bg-emerald-950/20 dark:border-emerald-900/30 dark:text-emerald-400" 
                      : "bg-rose-50 border-rose-100 text-rose-800 dark:bg-rose-950/20 dark:border-rose-900/30 dark:text-rose-400"
                  }`}>
                    {testResult.success ? (
                      <CheckCircle className="h-5 w-5 text-emerald-600 mt-0.5 shrink-0" />
                    ) : (
                      <AlertTriangle className="h-5 w-5 text-rose-600 mt-0.5 shrink-0" />
                    )}
                    <div>
                      <h4 className="text-sm font-bold">
                        {testResult.success ? "Kết nối hợp lệ" : "Lỗi kết nối"}
                      </h4>
                      <p className="text-xs mt-0.5 opacity-90">{testResult.message}</p>
                    </div>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                  <button
                    type="button"
                    disabled={testConnectionMutation.isPending}
                    onClick={handleTestConnection}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-900"
                  >
                    {testConnectionMutation.isPending ? (
                      <RefreshCw className="h-4 w-4 animate-spin" />
                    ) : (
                      <Activity className="h-4 w-4" />
                    )}
                    Kiểm tra kết nối
                  </button>

                  <button
                    type="submit"
                    disabled={saveConfigMutation.isPending}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-[#1f6a52] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#185340] disabled:opacity-50"
                  >
                    <Save className="h-4 w-4" />
                    {saveConfigMutation.isPending ? "Đang lưu..." : "Lưu cấu hình"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Tab Content: Tiến trình đồng bộ */}
      {activeTab === "sync" && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Cột trái: Điều khiển đồng bộ */}
          <div className="lg:col-span-7 space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3 mb-4 dark:border-slate-800">
                <Database className="h-5 w-5 text-[#1f6a52]" />
                <h2 className="text-lg font-bold text-[#1f3f38] dark:text-emerald-400">
                  Đồng bộ nền dữ liệu lớn (Background Task)
                </h2>
              </div>
              
              <p className="text-xs text-slate-500 mb-4">
                Dành cho việc import dữ liệu nền ban đầu lên tới 100k khách hàng. Tác vụ chạy ngầm trên máy chủ, tự động lọc và tránh Rate Limit Pancake POS.
              </p>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                    Khoảng thời gian phát sinh đơn gần nhất
                  </label>
                  <select
                    value={backgroundSyncMonths}
                    onChange={(e) => setBackgroundSyncMonths(e.target.value)}
                    disabled={backgroundSyncTaskId !== null}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1f6a52] focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                  >
                    <option value="12">12 tháng gần nhất (Khuyên dùng để có data nền tối ưu)</option>
                    <option value="24">24 tháng gần nhất</option>
                    <option value="all">Đồng bộ tất cả khách hàng (Có thể tốn nhiều thời gian)</option>
                  </select>
                </div>

                {backgroundSyncTaskId ? (
                  <div className="space-y-3 p-4 rounded-lg bg-emerald-50/50 border border-emerald-100 dark:bg-slate-950/20 dark:border-slate-800 text-xs text-emerald-800 dark:text-emerald-400">
                    <div className="flex justify-between font-semibold items-center gap-2">
                      {backgroundSyncStatus?.status === "paused" ? (
                        <span className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-bold">
                          <Pause className="h-3.5 w-3.5" />
                          Đang tạm dừng...
                        </span>
                      ) : (
                        <span className="flex items-center gap-1.5 text-emerald-850 dark:text-emerald-400 font-bold animate-pulse">
                          <RefreshCw className="h-3.5 w-3.5 animate-spin text-emerald-600 dark:text-emerald-400" />
                          Đang đồng bộ nền...
                        </span>
                      )}
                      
                      <div className="flex items-center gap-2">
                        {/* Nút Pause / Play */}
                        {backgroundSyncStatus?.status === "paused" ? (
                          <button
                            type="button"
                            onClick={handleResumeBackgroundSync}
                            className="inline-flex items-center justify-center p-1 rounded-full bg-emerald-100 hover:bg-emerald-200 text-emerald-800 dark:bg-emerald-900/40 dark:hover:bg-emerald-900/60 dark:text-emerald-400 transition-colors"
                            title="Tiếp tục đồng bộ"
                          >
                            <Play className="h-3.5 w-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={handlePauseBackgroundSync}
                            className="inline-flex items-center justify-center p-1 rounded-full bg-amber-100 hover:bg-amber-200 text-amber-800 dark:bg-amber-900/40 dark:hover:bg-amber-900/60 dark:text-amber-400 transition-colors"
                            title="Tạm dừng đồng bộ"
                          >
                            <Pause className="h-3.5 w-3.5" />
                          </button>
                        )}

                        {/* Nút Hủy (Cancel) */}
                        <button
                          type="button"
                          onClick={handleCancelBackgroundSync}
                          className="inline-flex items-center justify-center p-1 rounded-full bg-rose-100 hover:bg-rose-200 text-rose-800 dark:bg-rose-900/40 dark:hover:bg-rose-900/60 dark:text-rose-450 transition-colors"
                          title="Hủy hoàn toàn đồng bộ"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                        </button>

                        <span className="bg-emerald-100 dark:bg-emerald-950 px-2 py-0.5 rounded text-[10px] font-mono font-bold">
                          Task ID: {backgroundSyncTaskId}
                        </span>
                      </div>
                    </div>

                    {/* Progress Bar cho Background Sync */}
                    {backgroundSyncStatus && (
                      <div className="space-y-1.5 pt-2">
                        <div className="flex justify-between text-[10px] font-mono font-bold text-slate-500">
                          {backgroundSyncMonths === "all" ? (
                            <>
                              <span>Trang quét: {backgroundSyncStatus.current_page} / {backgroundSyncStatus.total_pages}</span>
                              <span>{Math.round((backgroundSyncStatus.current_page / (backgroundSyncStatus.total_pages || 1)) * 100)}%</span>
                            </>
                          ) : (
                            <>
                              <span>Trang quét: {backgroundSyncStatus.current_page} (Đang quét lọc {backgroundSyncMonths} tháng...)</span>
                              <span className={backgroundSyncStatus?.status === 'paused' ? 'text-amber-500' : 'text-emerald-600 dark:text-emerald-400 animate-pulse'}>
                                {backgroundSyncStatus?.status === 'paused' ? 'Tạm dừng' : 'Đang xử lý...'}
                              </span>
                            </>
                          )}
                        </div>
                        <div className="w-full bg-slate-200 dark:bg-slate-950 h-2 rounded-full overflow-hidden border border-slate-100 dark:border-slate-800">
                          {backgroundSyncMonths === "all" ? (
                            <div 
                              className={`h-full rounded-full transition-all duration-300 ${backgroundSyncStatus?.status === 'paused' ? 'bg-amber-500' : 'bg-emerald-600'}`}
                              style={{ width: `${(backgroundSyncStatus.current_page / (backgroundSyncStatus.total_pages || 1)) * 100}%` }}
                            />
                          ) : (
                            <div 
                              className={`h-full rounded-full ${backgroundSyncStatus?.status === 'paused' ? 'bg-amber-500' : 'bg-emerald-600 animate-pulse'}`}
                              style={{ width: "100%" }}
                            />
                          )}
                        </div>
                        {backgroundSyncMonths !== "all" && (
                          <p className="text-[10px] text-amber-600 dark:text-amber-400 italic mt-1 font-sans">
                            * Lưu ý: Hệ thống sẽ tự động hoàn thành và dừng ngay khi quét hết khách hàng trong {backgroundSyncMonths} tháng (thường chỉ quét vài trang đầu), không chạy hết toàn bộ {backgroundSyncStatus.total_pages || 4570} trang của shop.
                          </p>
                        )}
                      </div>
                    )}

                    {backgroundSyncStatus && (
                      <div className="grid grid-cols-2 gap-2 mt-2 font-mono text-[11px] bg-white/60 dark:bg-slate-950/40 p-2.5 rounded border border-slate-200 dark:border-slate-800">
                        <div>Đã xử lý: <span className="font-bold">{backgroundSyncStatus.processed}</span></div>
                        <div className="text-emerald-600 dark:text-emerald-400 font-bold">Thêm mới: +{backgroundSyncStatus.inserted}</div>
                        <div className="text-blue-600 dark:text-blue-400 font-bold">Cập nhật: ~{backgroundSyncStatus.updated}</div>
                        <div className="text-slate-500">Bỏ qua: {backgroundSyncStatus.skipped}</div>
                      </div>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleStartBackgroundSync}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#1f6a52] hover:bg-[#185340] text-white font-bold py-2.5 px-4 text-sm transition-colors shadow-sm"
                  >
                    <RefreshCw className="h-4 w-4" />
                    Bắt đầu đồng bộ nền
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Cột phải: Console Log Panel & Sync All option */}
          <div className="lg:col-span-5 flex flex-col h-full space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-slate-950 text-slate-200 p-5 shadow-sm flex flex-col flex-grow min-h-[350px]">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4 shrink-0">
                <div className="flex items-center gap-2">
                  <Terminal className="h-5 w-5 text-emerald-400" />
                  <h2 className="text-md font-bold text-emerald-400">
                    Nhật ký hoạt động (Console Log)
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSyncLogs([])}
                  className="text-[10px] font-bold text-slate-500 hover:text-slate-300 uppercase tracking-wider"
                >
                  Xóa log
                </button>
              </div>

              {/* Sync summary stats inside console */}
              {isSyncingAll && (
                <div className="space-y-2.5 p-3.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white mb-4 shrink-0">
                  <div className="flex justify-between font-semibold">
                    <span className="text-slate-300">Đồng bộ cuốn chiếu: Trang {syncAllPage} / {syncAllTotal}</span>
                    <span className="text-emerald-400 font-bold font-mono">{Math.round((syncAllPage / syncAllTotal) * 100)}%</span>
                  </div>
                  <div className="w-full bg-slate-950 h-2.5 rounded-full overflow-hidden border border-slate-800">
                    <div 
                      className="bg-gradient-to-r from-emerald-600 to-emerald-400 h-full rounded-full transition-all duration-300"
                      style={{ width: `${(syncAllPage / syncAllTotal) * 100}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-center text-[10px] pt-1.5 font-mono">
                    <div className="bg-slate-950/60 p-1.5 rounded border border-slate-900">
                      <p className="text-slate-500 font-sans text-[9px] uppercase font-bold">Xử lý</p>
                      <p className="font-bold text-white">{syncAccumStats.processed}</p>
                    </div>
                    <div className="bg-slate-950/60 p-1.5 rounded border border-slate-900">
                      <p className="text-emerald-500 font-sans text-[9px] uppercase font-bold">Mới</p>
                      <p className="font-bold text-emerald-400">+{syncAccumStats.inserted}</p>
                    </div>
                    <div className="bg-slate-950/60 p-1.5 rounded border border-slate-900">
                      <p className="text-blue-500 font-sans text-[9px] uppercase font-bold">Cập nhật</p>
                      <p className="font-bold text-blue-400">~{syncAccumStats.updated}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      cancelSyncRef.current = true;
                      setSyncLogs(prev => [`[${new Date().toLocaleTimeString()}] Đang yêu cầu dừng đồng bộ...`, ...prev]);
                    }}
                    className="w-full mt-2 rounded bg-rose-700 hover:bg-rose-800 text-white font-bold py-1.5 px-2 text-[10px] uppercase tracking-wider transition-colors shadow-sm"
                  >
                    Hủy đồng bộ
                  </button>
                </div>
              )}

              {syncStats && !isSyncingAll && (
                <div className="grid grid-cols-3 gap-2 p-3 rounded-lg bg-slate-900 border border-slate-800 text-center mb-4 shrink-0 font-mono text-xs">
                  <div>
                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Đã xử lý</p>
                    <p className="text-md font-bold text-white">{syncStats.processed}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-emerald-500 uppercase tracking-wider">Tạo mới</p>
                    <p className="text-md font-bold text-emerald-400">+{syncStats.inserted}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-blue-500 uppercase tracking-wider">Cập nhật</p>
                    <p className="text-md font-bold text-blue-400">~{syncStats.updated}</p>
                  </div>
                </div>
              )}

              {/* Scrollable console terminal logs */}
              <div className="flex-grow overflow-y-auto max-h-[150px] font-mono text-[11px] space-y-2 p-3 rounded-lg bg-slate-950 border border-slate-900 scrollbar-thin scrollbar-thumb-slate-800">
                {syncLogs.length === 0 ? (
                  <p className="text-slate-600 italic">Sẵn sàng. Chưa có hoạt động nào được ghi nhận...</p>
                ) : (
                  syncLogs.map((log, index) => {
                    let colorClass = "text-slate-400";
                    if (log.includes("[LỖI]")) {
                      colorClass = "text-rose-400 font-semibold";
                    } else if (log.includes("thành công") || log.includes("HOÀN THÀNH")) {
                      colorClass = "text-emerald-400 font-semibold";
                    } else if (log.includes("Đang") || log.includes("BẮT ĐẦU")) {
                      colorClass = "text-amber-400";
                    }
                    return (
                      <div key={index} className={`break-words leading-relaxed ${colorClass}`}>
                        {log}
                      </div>
                    );
                  })
                )}
              </div>
              
              {/* Sync All Button at the bottom of console card */}
              <div className="border-t border-slate-800 pt-3 mt-4 shrink-0">
                <button
                  type="button"
                  disabled={syncAllMutation.isPending || isSyncingAll}
                  onClick={handleSyncAllNow}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-2 px-3 text-xs transition-colors shadow-sm disabled:opacity-45"
                >
                  {isSyncingAll ? (
                    <>
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                      Đang đồng bộ cuốn chiếu ({Math.round((syncAllPage / syncAllTotal) * 100)}%)...
                    </>
                  ) : syncAllMutation.isPending ? (
                    <>
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                      Đang chạy đồng bộ...
                    </>
                  ) : (
                    <>
                      <Database className="h-3.5 w-3.5" />
                      Đồng bộ toàn bộ lập tức ({previewData?.totalSyncedInDb || 0} đã có trong DB)
                    </>
                  )}
                </button>
                <p className="text-[10px] text-slate-500 mt-1 text-center font-sans">
                  * Quét và kéo toàn bộ hàng ngàn khách hàng từ Pancake, tự động đối chiếu số điện thoại, số đơn, chi tiêu và lần mua cuối.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab Content: Khách hàng */}
      {activeTab === "customers" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between border-b border-slate-100 pb-4 mb-4 dark:border-slate-800 gap-3">
          <div className="flex items-center gap-2">
            <Database className="h-5 w-5 text-[#1f6a52]" />
            <div>
              <h2 className="text-lg font-bold text-[#1f3f38] dark:text-emerald-400">
                Phê duyệt & Đồng bộ khách hàng
              </h2>
              <p className="text-xs text-slate-500">
                Nhấp vào tiêu đề **Số đơn**, **Chi tiêu**, hoặc **Lần mua cuối** để xếp hạng khách hàng trực quan.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Search Input Box */}
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-1.5">
              <div className="relative">
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Tìm theo tên, SĐT..."
                  className="rounded-lg border border-slate-200 pl-8 pr-3 py-1.5 text-xs w-44 focus:border-[#1f6a52] focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                />
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 h-3.5 w-3.5" />
              </div>
              <button
                type="submit"
                className="bg-[#1f6a52] hover:bg-[#185340] text-white font-bold px-3 py-1.5 rounded-lg text-xs transition-colors"
              >
                Tìm
              </button>
            </form>

            {/* Bộ lọc khoảng ngày tạo */}
            <div className="flex items-center gap-1 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800">
              <Calendar size={13} className="text-slate-500" />
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPreviewPage(1);
                  if (!previewEnabled) setPreviewEnabled(true);
                }}
                className="bg-transparent text-[11px] outline-none text-slate-700 dark:text-slate-200 focus:ring-0 focus:outline-none w-28 cursor-pointer"
                title="Từ ngày tạo khách"
              />
              <span className="text-slate-400 text-[10px] px-0.5">→</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPreviewPage(1);
                  if (!previewEnabled) setPreviewEnabled(true);
                }}
                className="bg-transparent text-[11px] outline-none text-slate-700 dark:text-slate-200 focus:ring-0 focus:outline-none w-28 cursor-pointer"
                title="Đến ngày tạo khách"
              />
              {(startDate || endDate) && (
                <button
                  type="button"
                  onClick={() => {
                    setStartDate("");
                    setEndDate("");
                    setPreviewPage(1);
                  }}
                  className="ml-1 text-[10px] text-rose-600 hover:text-rose-700 font-bold hover:underline"
                >
                  Xóa
                </button>
              )}
            </div>

            {/* Lọc trạng thái hoạt động (Chỉ áp dụng khi source là DB) */}
            {(source === "db" || source === "master") && (
              <div className="flex items-center gap-1.5">
                <Filter size={14} className="text-slate-500" />
                <select
                  value={isActiveFilter}
                  onChange={(e) => {
                    setIsActiveFilter(e.target.value);
                    setPreviewPage(1);
                  }}
                  className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-semibold focus:border-[#1f6a52] focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                >
                  <option value="true">Đang hoạt động (Active)</option>
                  <option value="false">Ngừng hoạt động (Inactive)</option>
                  <option value="all">Tất cả trạng thái</option>
                </select>
              </div>
            )}

            {/* Nguồn dữ liệu toggle */}
            <div className="flex items-center gap-1.5">
              <Database size={14} className="text-slate-500" />
              <select
                value={source}
                onChange={(e) => {
                  setSource(e.target.value as any);
                  setPreviewPage(1);
                  if (!previewEnabled) setPreviewEnabled(true);
                }}
                className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-semibold focus:border-[#1f6a52] focus:outline-none dark:border-slate-800 dark:bg-slate-950"
              >
                <option value="api">Nguồn: Pancake API Live</option>
                <option value="db">Nguồn: Cơ sở dữ liệu đã đồng bộ</option>
                <option value="master">Nguồn: Tệp kích hoạt / customer master</option>
              </select>
            </div>

            {source === "master" && (
              <div className="flex items-center gap-1.5">
                <ShieldCheck size={14} className="text-slate-500" />
                <select
                  value={activationFilter}
                  onChange={(e) => {
                    setActivationFilter(e.target.value as any);
                    setPreviewPage(1);
                  }}
                  className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs focus:border-[#1f6a52] focus:outline-none dark:border-slate-800 dark:bg-slate-950"
                >
                  <option value="all">Kích hoạt: tất cả</option>
                  <option value="synced_only">Chưa mời kích hoạt</option>
                  <option value="invited">Đã mời kích hoạt</option>
                  <option value="activated">Đã kích hoạt</option>
                </select>
              </div>
            )}

            {/* Status duplicate filter selector */}
            <div className="flex items-center gap-1.5">
              <Filter size={14} className="text-slate-500" />
              <select
                value={statusFilter}
                disabled={source === "db" || source === "master"}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs focus:border-[#1f6a52] focus:outline-none dark:border-slate-800 dark:bg-slate-950 disabled:opacity-50"
              >
                {source === "db" || source === "master" ? (
                  <option value="all">Bộ lọc trạng thái (Không áp dụng ở DB)</option>
                ) : (
                  <>
                    <option value="all">Tất cả khách xem trước</option>
                    <option value="new">Khách mới (Chưa có trong DB)</option>
                    <option value="existing">Khách trùng khớp DB (Cập nhật)</option>
                    <option value="duplicate_list">Bị trùng SĐT (Nội bộ danh sách)</option>
                  </>
                )}
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-slate-500" />
              <select
                value={approvalFilter}
                onChange={(e) => setApprovalFilter(e.target.value as any)}
                disabled={source === "master"}
                className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs focus:border-[#1f6a52] focus:outline-none dark:border-slate-800 dark:bg-slate-950"
              >
                <option value="all">Trạng thái import: tất cả</option>
                <option value="draft">Nháp / staged</option>
                <option value="approved">Đã duyệt / merged</option>
                <option value="invalid_phone">SĐT không hợp lệ</option>
                <option value="duplicate_candidate">Nghi trùng SĐT</option>
              </select>
            </div>

            <button
              type="button"
              disabled={isFetchingActiveSource}
              onClick={handleLoadPreview}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#1f3f38] font-bold px-3.5 py-1.5 text-xs transition-colors dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200"
            >
              {isFetchingActiveSource ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#1f6a52]" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5 text-[#1f6a52]" />
              )}
              Xem trước
            </button>

            {source === "api" && (
              <button
                type="button"
                disabled={!startDate || !endDate || isFetchingActiveSource}
                onClick={() => setIsSyncConfirmOpen(true)}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-750 hover:bg-emerald-800 text-white font-bold px-3.5 py-1.5 text-xs transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                title={(!startDate || !endDate) ? "Vui lòng chọn khoảng ngày tạo để đồng bộ" : "Đồng bộ những khách hàng trong khoảng ngày này"}
              >
                <Database className="h-3.5 w-3.5" />
                Đồng bộ khách hàng
              </button>
            )}
          </div>
        </div>

        {/* Warning banner about Live API date filtering limits */}
        {source === "api" && (startDate || endDate) && (
          <div className="rounded-xl border border-amber-100 bg-amber-50/70 p-3 text-amber-900 dark:border-amber-900/30 dark:bg-amber-950/20 dark:text-amber-400 flex items-start gap-2.5 mb-4 text-xs">
            <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-amber-600 dark:text-amber-400 animate-pulse" />
            <div>
              <p className="font-semibold">⚠️ Chú ý giới hạn Xem trước (Live API):</p>
              <p className="text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                Chế độ <strong>Xem trực tiếp (Live API)</strong> giờ chỉ dùng để kiểm tra nhanh dữ liệu ở trang hiện tại trước khi import. 
                Để xem đầy đủ và phân trang chính xác toàn bộ tệp lớn, vui lòng bấm nút <strong>Đồng bộ khách hàng</strong> để đưa vào staging, sau đó chuyển sang chế độ <strong>"Nguồn: Cơ sở dữ liệu đã đồng bộ"</strong>.
              </p>
            </div>
          </div>
        )}

        {/* Display instructions if not loaded yet */}
        {!previewEnabled && !hasLoadedSourceData && (
          <div className="text-center py-12 text-slate-400 bg-slate-50/50 dark:bg-slate-950/20 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
            <Users className="h-10 w-10 mx-auto text-slate-300 dark:text-slate-800 mb-2" />
            <p className="text-sm font-semibold">Chưa tải danh sách xem trước</p>
            <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
              Sử dụng các bộ lọc, chọn số lượng hiển thị (lên đến 100 khách) hoặc nhấn nút **Xem trước** để bắt đầu.
            </p>
          </div>
        )}

        {/* Error message */}
        {activeSourceError && (
          <div className="rounded-xl border border-rose-100 bg-rose-50 p-4 text-rose-800 dark:border-rose-900/30 dark:bg-rose-950/20 dark:text-rose-400 flex items-start gap-2 mb-4">
            <AlertTriangle className="h-5 w-5 mt-0.5 shrink-0" />
            <div>
              <h4 className="text-sm font-bold">Lỗi tải danh sách xem trước</h4>
              <p className="text-xs mt-1">
                {(activeSourceError as any)?.message || "Đã xảy ra lỗi tải dữ liệu."}
              </p>
              <p className="text-[10px] text-rose-700/80 dark:text-rose-400/80 mt-1 italic font-semibold">
                * Gợi ý: Nếu bạn vừa đổi API Key/Shop ID, hãy nhấn nút "Lưu cấu hình" trước rồi mới nhấn "Xem trước".
              </p>
            </div>
          </div>
        )}

        {/* Table & Pagination Controls */}
        {previewEnabled && hasLoadedSourceData && (
          <div className="space-y-4">
            {source !== "master" && (
            <div className="grid gap-3 md:grid-cols-5">
              <div className="rounded-xl border border-slate-200 bg-white px-3 py-3 text-xs">
                <div className="text-slate-500">SĐT hợp lệ</div>
                <div className="mt-1 text-lg font-bold text-emerald-700">{previewData?.valid_phone_count || 0}</div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white px-3 py-3 text-xs">
                <div className="text-slate-500">SĐT lỗi</div>
                <div className="mt-1 text-lg font-bold text-rose-700">{previewData?.invalid_phone_count || 0}</div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white px-3 py-3 text-xs">
                <div className="text-slate-500">Nghi trùng</div>
                <div className="mt-1 text-lg font-bold text-amber-700">{previewData?.duplicate_phone_count || 0}</div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white px-3 py-3 text-xs">
                <div className="text-slate-500">Nháp / staged</div>
                <div className="mt-1 text-lg font-bold text-slate-800">{previewData?.staged_count || 0}</div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white px-3 py-3 text-xs">
                <div className="text-slate-500">Approved / merged</div>
                <div className="mt-1 text-lg font-bold text-[#1f6a52]">{(previewData?.approved_count || 0) + (previewData?.merged_count || 0)}</div>
              </div>
            </div>
            )}

            {/* Info notice about current Mode */}
            <div className="text-[11px] px-3.5 py-2 rounded-lg border bg-slate-50/50 text-slate-600 dark:bg-slate-950/20 dark:border-slate-800 flex items-center gap-2">
              <AlertCircle size={14} className="text-[#1f6a52] shrink-0" />
              <span>
                {source === "api" ? (
                  <>
                    Đang hiển thị dữ liệu trực tiếp từ <strong>Pancake API Live</strong> ở phạm vi <strong>trang hiện tại</strong> để kiểm tra nhanh dữ liệu đầu vào trước khi import lớn. Để rà soát đầy đủ 134k khách, hãy đồng bộ vào staging rồi chuyển sang <strong>Nguồn: Cơ sở dữ liệu đã đồng bộ</strong>.
                  </>
                ) : source === "master" ? (
                  <>
                    Đang hiển thị dữ liệu từ <strong>customer master</strong> để vận hành lời mời kích hoạt tài khoản. Đây là tệp khách đã hợp nhất phục vụ Zalo, campaign và kích hoạt web account.
                  </>
                ) : (
                  <>
                    Đang hiển thị dữ liệu từ <strong>Cơ sở dữ liệu của bạn</strong>. Hỗ trợ tìm kiếm và sắp xếp toàn cục chính xác trên toàn bộ {previewData?.total || 0} khách hàng đã đồng bộ.
                  </>
                )}
              </span>
            </div>

            {/* Selection floating action bar */}
            <div className="flex flex-col md:flex-row items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Đang hiển thị: <span className="text-[#1f6a52] font-bold">{displayCustomers.length}</span> khách hàng.
                  Đã chọn: <span className="text-[#1f6a52] font-bold">{displayCustomers.filter(c => selectedIds.has(c.pancake_customer_id)).length}</span> khách.
                </span>
                
                {/* Bulk selection actions */}
                {source === "api" && (
                  <div className="flex gap-1.5 ml-2">
                    <button
                      type="button"
                      onClick={selectOnlyNew}
                      className="px-2 py-1 bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold rounded hover:bg-emerald-100 transition-colors"
                    >
                      Chọn nhanh khách mới
                    </button>
                    <button
                      type="button"
                      onClick={deselectDuplicates}
                      className="px-2 py-1 bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-bold rounded hover:bg-amber-100 transition-colors"
                    >
                      Bỏ chọn hàng bị trùng
                    </button>
                  </div>
                )}
              </div>
              
              <button
                type="button"
                disabled={
                  selectedIds.size === 0 ||
                  (source === "master" ? inviteActivationMutation.isPending : syncSelectedMutation.isPending)
                }
                onClick={source === "master" ? handleInviteActivation : handleSyncSelected}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1f6a52] hover:bg-[#185340] text-white font-bold px-4 py-2 text-xs transition-colors disabled:opacity-40 disabled:cursor-not-allowed shadow-sm shrink-0"
              >
                {source === "master" ? (
                  inviteActivationMutation.isPending ? (
                    <>
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                      Đang gửi lời mời...
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-3.5 w-3.5" />
                      Mời kích hoạt khách đã chọn
                    </>
                  )
                ) : syncSelectedMutation.isPending ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    Đang đồng bộ...
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Đồng ý & Đồng bộ khách đã chọn
                  </>
                )}
              </button>
            </div>

            {/* Customer Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950 text-slate-500 font-bold uppercase tracking-wider select-none">
                    <th className="px-3 py-3.5 w-10">
                      <input
                        type="checkbox"
                        checked={(() => {
                          const selectable = source === "db"
                            ? displayCustomers.filter(c => !c.is_approved && c.sync_status !== "invalid_phone" && c.sync_status !== "duplicate_candidate")
                            : source === "master"
                              ? displayCustomers.filter(c => c.db_record?.sync_status !== "activated" && !c.is_approved)
                              : displayCustomers;
                          return selectable.length > 0 && selectable.every(c => selectedIds.has(c.pancake_customer_id));
                        })()}
                        onChange={toggleSelectAll}
                        className="rounded border-slate-300 text-[#1f6a52] focus:ring-[#1f6a52] h-4 w-4 cursor-pointer"
                      />
                    </th>
                    <th className="px-3 py-3.5">ID Pancake</th>
                    <th className="px-3 py-3.5">Họ Tên</th>
                    <th className="px-3 py-3.5">Số điện thoại</th>
                    <th className="px-3 py-3.5">Email</th>
                    
                    {/* Sortable headers for ranking */}
                    <th 
                      onClick={() => handleSort("order_count")}
                      className="px-3 py-3.5 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors select-none"
                    >
                      <div className="flex items-center gap-1">
                        <ShoppingBag size={13} className="text-[#1f6a52]" />
                        Đã nhận
                        {sortKey === "order_count" ? (
                          sortOrder === "asc" ? <ArrowUp size={11} className="text-[#1f6a52] font-bold" /> : <ArrowDown size={11} className="text-[#1f6a52] font-bold" />
                        ) : (
                          <ArrowUpDown size={11} className="text-slate-400" />
                        )}
                      </div>
                    </th>
                    <th 
                      onClick={() => handleSort("purchased_amount")}
                      className="px-3 py-3.5 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors select-none"
                    >
                      <div className="flex items-center gap-1">
                        <DollarSign size={13} className="text-[#1f6a52]" />
                        Số tiền đã chi
                        {sortKey === "purchased_amount" ? (
                          sortOrder === "asc" ? <ArrowUp size={11} className="text-[#1f6a52] font-bold" /> : <ArrowDown size={11} className="text-[#1f6a52] font-bold" />
                        ) : (
                          <ArrowUpDown size={11} className="text-slate-400" />
                        )}
                      </div>
                    </th>
                    <th 
                      onClick={() => handleSort("last_order_at")}
                      className="px-3 py-3.5 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors select-none"
                    >
                      <div className="flex items-center gap-1">
                        <Calendar size={13} className="text-[#1f6a52]" />
                        Lần mua cuối
                        {sortKey === "last_order_at" ? (
                          sortOrder === "asc" ? <ArrowUp size={11} className="text-[#1f6a52] font-bold" /> : <ArrowDown size={11} className="text-[#1f6a52] font-bold" />
                        ) : (
                          <ArrowUpDown size={11} className="text-slate-400" />
                        )}
                      </div>
                    </th>
                    <th 
                      onClick={() => handleSort("inserted_at" as any)}
                      className="px-3 py-3.5 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors select-none"
                    >
                      <div className="flex items-center gap-1">
                        <Calendar size={13} className="text-[#1f6a52]" />
                        Ngày tạo
                        {sortKey === "inserted_at" ? (
                          sortOrder === "asc" ? <ArrowUp size={11} className="text-[#1f6a52] font-bold" /> : <ArrowDown size={11} className="text-[#1f6a52] font-bold" />
                        ) : (
                          <ArrowUpDown size={11} className="text-slate-400" />
                        )}
                      </div>
                    </th>

                    <th className="px-3 py-3.5 text-center">Trạng thái so sánh</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                  {displayCustomers.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="px-4 py-8 text-center text-slate-400 italic">
                        Không tìm thấy khách hàng nào khớp với bộ lọc hiện tại.
                      </td>
                    </tr>
                  ) : (
                    displayCustomers.map((customer) => {
                      const isSelected = selectedIds.has(customer.pancake_customer_id);
                      const isDupInList = customer.phone ? (phoneCounts.get(customer.phone?.trim()) || 0) > 1 : false;
                      const syncStatus = customer.sync_status || (customer.is_approved ? "merged" : "draft");
                      
                      return (
                        <tr 
                          key={customer.pancake_customer_id}
                          className={`hover:bg-slate-50/50 dark:hover:bg-slate-950/20 transition-colors ${
                            isSelected ? "bg-emerald-50/20 dark:bg-emerald-950/5" : ""
                          }`}
                        >
                          <td className="px-3 py-3.5">
                            {source === "master" ? (
                              <input
                                type="checkbox"
                                checked={isSelected || customer.db_record?.sync_status === "activated"}
                                disabled={customer.db_record?.sync_status === "activated"}
                                onChange={() => toggleRow(customer.pancake_customer_id)}
                                className="rounded border-slate-300 text-[#1f6a52] focus:ring-[#1f6a52] h-4 w-4 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                              />
                            ) : customer.is_approved || syncStatus === "merged" || syncStatus === "invalid_phone" || syncStatus === "duplicate_candidate" ? (
                              <input
                                type="checkbox"
                                checked={customer.is_approved || syncStatus === "merged"}
                                disabled={true}
                                className="rounded border-slate-200 text-slate-300 h-4 w-4 cursor-not-allowed opacity-40"
                              />
                            ) : (
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => toggleRow(customer.pancake_customer_id)}
                                className="rounded border-slate-300 text-[#1f6a52] focus:ring-[#1f6a52] h-4 w-4 cursor-pointer"
                              />
                            )}
                          </td>
                          <td className="px-3 py-3.5 font-mono text-slate-500">
                            {source === "master" ? (customer.db_record?.pancake_customer_id || customer.pancake_customer_id) : customer.pancake_customer_id}
                          </td>
                          <td className="px-3 py-3.5 font-semibold text-slate-800 dark:text-slate-200">
                            {customer.full_name || <span className="text-slate-400 italic">Không tên</span>}
                          </td>
                          <td className="px-3 py-3.5 font-semibold font-mono">
                            {customer.phone}
                          </td>
                          <td className="px-3 py-3.5 font-mono text-slate-500">
                            {customer.email || <span className="text-slate-400 italic">-</span>}
                          </td>
                          
                          {/* Metrics columns */}
                          <td className="px-3 py-3.5 font-semibold">
                            {customer.order_count}
                          </td>
                          <td className="px-3 py-3.5 font-mono text-slate-600 dark:text-slate-400">
                            {formatCurrency(customer.purchased_amount)}
                          </td>
                          <td className="px-3 py-3.5 text-slate-500 font-mono text-[11px]">
                            {formatLastPurchase(customer.last_order_at)}
                          </td>
                          <td className="px-3 py-3.5 text-slate-500 font-mono text-[11px]">
                            {customer.inserted_at ? new Date(customer.inserted_at).toLocaleDateString("vi-VN") : "-"}
                          </td>

                          <td className="px-3 py-3.5 text-center">
                            <div className="inline-flex flex-col items-center gap-1">
                              {source === "master" ? (
                                customer.db_record?.sync_status === "activated" ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700 border border-emerald-200">
                                    <ShieldCheck size={10} />
                                    Đã kích hoạt
                                  </span>
                                ) : customer.db_record?.sync_status === "invited" ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700 border border-blue-200">
                                    <UserPlus size={10} />
                                    Đã mời kích hoạt
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-700 border border-amber-200">
                                    <FileText size={10} />
                                    Chưa mời kích hoạt
                                  </span>
                                )
                              ) : syncStatus === "invalid_phone" ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-[10px] font-bold text-rose-700 border border-rose-200">
                                  <AlertCircle size={10} />
                                  SĐT không hợp lệ
                                </span>
                              ) : syncStatus === "duplicate_candidate" ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-700 border border-amber-200">
                                  <AlertCircle size={10} />
                                  Nghi trùng SĐT
                                </span>
                              ) : customer.is_approved ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700 border border-emerald-200 dark:bg-emerald-950/20 dark:text-emerald-400 dark:border-emerald-900/30">
                                  <ShieldCheck size={10} />
                                  Đã đồng bộ
                                </span>
                              ) : (
                                <>
                                  {source === "db" ? (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-700 border border-amber-200 dark:bg-amber-950/20 dark:text-amber-400 dark:border-amber-900/30">
                                      <FileText size={10} />
                                      Khách nháp (staged)
                                    </span>
                                  ) : (
                                    <>
                                      {/* Display database duplication status */}
                                      {customer.is_existing ? (
                                        <div className="flex flex-col items-center">
                                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-700 border border-amber-200 dark:bg-amber-950/20 dark:text-amber-400 dark:border-amber-900/30">
                                            <RefreshCw size={10} className="animate-spin-slow" />
                                            Cập nhật DB
                                          </span>
                                          {customer.db_record && (
                                            <span className="text-[9px] text-slate-400 mt-0.5 max-w-[120px] truncate">
                                              {customer.db_record.full_name} ({customer.db_record.order_count} đơn)
                                            </span>
                                          )}
                                        </div>
                                      ) : (
                                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700 border border-emerald-200 dark:bg-emerald-950/20 dark:text-emerald-400 dark:border-emerald-900/30">
                                          <UserPlus size={10} />
                                          Sẽ thêm mới
                                        </span>
                                      )}

                                      {/* Display list duplication status */}
                                      {isDupInList && (
                                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[9px] font-bold text-rose-700 border border-rose-200 dark:bg-rose-950/20 dark:text-rose-400 dark:border-rose-900/30">
                                          <AlertCircle size={8} />
                                          Trùng SĐT (Danh sách)
                                        </span>
                                      )}
                                    </>
                                  )}
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination controls */}
            <div className="flex items-center justify-between pt-2">
              <div className="text-xs text-slate-500">
                Hiển thị trang <span className="font-bold">{previewPage}</span> / <span className="font-bold">{source === "master" ? (customerMasterData?.pagination?.totalPages || 1) : (previewData?.total_pages || 1)}</span> (Tổng số: <span className="font-bold text-[#1f6a52] dark:text-emerald-400">{source === "master" ? (customerMasterData?.pagination?.total || 0) : (previewData?.total || 0)}</span> khách hàng)
              </div>

              <div className="flex items-center gap-2">
                {/* Pagination Controls */}
                <div className="flex gap-1">
                  <button
                    type="button"
                    disabled={previewPage === 1 || isFetchingActiveSource}
                    onClick={() => {
                      setPreviewPage(prev => Math.max(1, prev - 1));
                      if (previewEnabled) {
                        setTimeout(() => refetchActiveSource(), 50);
                      }
                    }}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800"
                  >
                    <ChevronLeft size={16} />
                  </button>

                  {(() => {
                    const totalPages = source === "master"
                      ? (customerMasterData?.pagination?.totalPages || null)
                      : (previewData?.total_pages || null);

                    if (totalPages && totalPages > 1) {
                      const pages: (number | string)[] = [];
                      if (totalPages <= 7) {
                        for (let i = 1; i <= totalPages; i++) {
                          pages.push(i);
                        }
                      } else {
                        // Page 1 is always included
                        pages.push(1);

                        if (previewPage > 4) {
                          pages.push("...");
                        }

                        let start = Math.max(2, previewPage - 2);
                        let end = Math.min(totalPages - 1, previewPage + 2);

                        if (previewPage <= 4) {
                          start = 2;
                          end = 5;
                        } else if (previewPage >= totalPages - 3) {
                          start = totalPages - 4;
                          end = totalPages - 1;
                        }

                        for (let i = start; i <= end; i++) {
                          if (!pages.includes(i)) {
                            pages.push(i);
                          }
                        }

                        if (previewPage < totalPages - 3) {
                          pages.push("...");
                        }

                        // Last page is always included
                        if (!pages.includes(totalPages)) {
                          pages.push(totalPages);
                        }
                      }

                      return pages.map((p, idx) => {
                        if (p === "...") {
                          return (
                            <span
                              key={`ellipsis-${idx}`}
                              className="inline-flex h-8 w-8 items-center justify-center text-slate-400 select-none text-xs"
                            >
                              ...
                            </span>
                          );
                        }
                        const pageNum = p as number;
                        return (
                          <button
                            key={pageNum}
                            type="button"
                            disabled={isFetchingActiveSource}
                            onClick={() => {
                              if (pageNum !== previewPage) {
                                setPreviewPage(pageNum);
                                if (previewEnabled) {
                                  setTimeout(() => refetchActiveSource(), 50);
                                }
                              }
                            }}
                            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border text-xs font-semibold transition-all ${
                              pageNum === previewPage
                                ? "border-[#1f6a52] bg-[#1f6a52] text-white font-bold"
                                : "border-slate-200 bg-white hover:bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800 dark:text-slate-300"
                            }`}
                          >
                            {pageNum}
                          </button>
                        );
                      });
                    }

                    // Fallback to basic rendering if totalPages is null
                    const pages = [];
                    const startPage = Math.max(1, previewPage - 1);
                    const endPage = previewPage + ((source === "master" ? (previewPage < (customerMasterData?.pagination?.totalPages || 1)) : previewData?.has_more) ? 1 : 0);
                    for (let i = startPage; i <= endPage; i++) {
                      pages.push(i);
                    }
                    if (pages.length === 0) pages.push(1);

                    return pages.map(p => (
                      <button
                        key={p}
                        type="button"
                        disabled={isFetchingActiveSource}
                        onClick={() => {
                          if (p !== previewPage) {
                            setPreviewPage(p);
                            if (previewEnabled) {
                              setTimeout(() => refetchActiveSource(), 50);
                            }
                          }
                        }}
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border text-xs font-semibold transition-all ${
                          p === previewPage
                            ? "border-[#1f6a52] bg-[#1f6a52] text-white font-bold"
                            : "border-slate-200 bg-white hover:bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800 dark:text-slate-300"
                        }`}
                      >
                        {p}
                      </button>
                    ));
                  })()}

                  <button
                    type="button"
                    disabled={!(source === "master" ? previewPage < (customerMasterData?.pagination?.totalPages || 1) : previewData?.has_more) || isFetchingActiveSource}
                    onClick={() => {
                      setPreviewPage(prev => prev + 1);
                      if (previewEnabled) {
                        setTimeout(() => refetchActiveSource(), 50);
                      }
                    }}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>

                {/* Page Size Select Dropdown */}
                <div className="relative inline-block text-left ml-1">
                  <div>
                    <button
                      type="button"
                      onClick={() => setIsLimitDropdownOpen(!isLimitDropdownOpen)}
                      className="inline-flex w-32 justify-between items-center gap-x-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm border border-slate-200 hover:bg-slate-50 focus:outline-none dark:bg-slate-900 dark:text-slate-300 dark:border-slate-800 cursor-pointer"
                      id="limit-menu-button"
                      aria-expanded={isLimitDropdownOpen}
                      aria-haspopup="true"
                    >
                      <span>{previewLimit} / trang</span>
                      <Search size={12} className="text-slate-400 shrink-0" />
                    </button>
                  </div>

                  {isLimitDropdownOpen && (
                    <>
                      <div 
                        className="fixed inset-0 z-30" 
                        onClick={() => setIsLimitDropdownOpen(false)}
                      />
                      <div
                        className="absolute right-0 bottom-full mb-1 z-40 w-32 origin-bottom-right rounded-lg bg-white shadow-lg border border-slate-100 dark:border-slate-800 focus:outline-none dark:bg-slate-950"
                        role="menu"
                        aria-orientation="vertical"
                        aria-labelledby="limit-menu-button"
                      >
                        <div className="py-1" role="none">
                          {[30, 50, 100, 150, 200, 500, 1000].map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => {
                                setPreviewLimit(opt);
                                setPreviewPage(1);
                                setIsLimitDropdownOpen(false);
                                if (previewEnabled) {
                                  setTimeout(() => refetchPreview(), 50);
                                }
                              }}
                              className={`block w-full text-left px-4 py-2 text-xs transition-colors ${
                                previewLimit === opt
                                  ? "bg-slate-100 text-slate-900 font-bold dark:bg-slate-900 dark:text-white"
                                  : "text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-900 cursor-pointer"
                              }`}
                              role="menuitem"
                            >
                              {opt} / trang
                            </button>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
      )}

      {/* Modal: Xác nhận đồng bộ theo khoảng ngày */}
      {isSyncConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900 transition-all">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-3 mb-4 dark:border-slate-800">
              <Database className="h-6 w-6 text-[#1f6a52] dark:text-emerald-400" />
              <h3 className="text-md font-bold text-[#1f3f38] dark:text-emerald-400">
                Xác nhận đồng bộ khách hàng
              </h3>
            </div>

            <div className="space-y-3.5 py-1 text-sm text-slate-600 dark:text-slate-300">
              <p>
                Bạn có chắc chắn muốn bắt đầu tiến trình import khách hàng từ Pancake POS API với cấu hình sau?
              </p>
              
              <div className="rounded-lg bg-slate-50 dark:bg-slate-950/50 p-3.5 border border-slate-100 dark:border-slate-800 space-y-2 text-xs font-medium">
                <div className="flex justify-between">
                  <span className="text-slate-500">Từ ngày tạo:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{startDate}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Đến ngày tạo:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{endDate}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Số lượng user ước tính:</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400 font-mono text-sm">
                    ~{previewData?.total || 0} khách hàng
                  </span>
                </div>
              </div>

              <p className="text-xs text-rose-600 dark:text-rose-400 italic">
                * Lưu ý: Tiến trình đồng bộ sẽ chạy cuốn chiếu. Sau khi xác nhận, hệ thống sẽ tự động chuyển bạn sang tab <strong>Tiến trình đồng bộ</strong> để theo dõi tiến độ quét trang thời gian thực.
              </p>
            </div>

            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4 mt-4 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsSyncConfirmOpen(false)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-850 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsSyncConfirmOpen(false);
                  setActiveTab("sync");
                  setTimeout(() => {
                    handleSyncAllNow();
                  }, 150);
                }}
                className="rounded-lg bg-[#1f6a52] hover:bg-[#185340] px-4 py-2 text-xs font-bold text-white shadow-sm"
              >
                Xác nhận đồng bộ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
