"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle,
  Database,
  Layers3,
  Link2,
  PackageCheck,
  RefreshCw,
  Search,
} from "lucide-react";
import {
  approvePancakeProduct,
  bulkApprovePancakeProducts,
  getActivePancakeProductSyncTask,
  getPancakeProductSyncTask,
  listAdminCategories,
  listPancakeProductCategoryMappings,
  listPancakeStagedProducts,
  savePancakeProductCategoryMappings,
  startPancakeProductSync,
  type PancakeProductStatus,
  type PancakeStagedProduct,
} from "../api/admin.api";

const money = (value: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(value || 0);

const statusLabel: Record<Exclude<PancakeProductStatus, "all">, string> = {
  pending_mapping: "Chờ map danh mục",
  ready: "Sẵn sàng duyệt",
  published: "Đã xuất bản",
  error: "Cần xử lý",
};

const statusClass: Record<Exclude<PancakeProductStatus, "all">, string> = {
  pending_mapping: "bg-amber-50 text-amber-700 border-amber-100",
  ready: "bg-emerald-50 text-emerald-700 border-emerald-100",
  published: "bg-slate-100 text-slate-700 border-slate-200",
  error: "bg-rose-50 text-rose-700 border-rose-100",
};

export default function PancakeProductSyncPanel() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<PancakeProductStatus>("all");
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [taskId, setTaskId] = useState<string | null>(null);

  const stagedQuery = useQuery({
    queryKey: ["pancake-products-staged", page, status, search],
    queryFn: () => listPancakeStagedProducts({ page, limit: 20, status, search }),
  });

  const mappingsQuery = useQuery({
    queryKey: ["pancake-product-category-mappings"],
    queryFn: listPancakeProductCategoryMappings,
  });

  const categoriesQuery = useQuery({
    queryKey: ["admin-categories-for-pancake-products"],
    queryFn: () => listAdminCategories({ page: 1, limit: 500, search: "", is_active: "active" }),
  });

  useEffect(() => {
    getActivePancakeProductSyncTask()
      .then((task) => {
        if (task?.taskId) setTaskId(task.taskId);
      })
      .catch(() => {});
  }, []);

  const taskQuery = useQuery({
    queryKey: ["pancake-product-sync-task", taskId],
    queryFn: () => getPancakeProductSyncTask(taskId || ""),
    enabled: Boolean(taskId),
    refetchInterval: (query) => {
      const statusValue = query.state.data?.status;
      return statusValue === "running" || statusValue === "paused" ? 2000 : false;
    },
  });

  useEffect(() => {
    const statusValue = taskQuery.data?.status;
    if (statusValue === "completed" || statusValue === "failed") {
      qc.invalidateQueries({ queryKey: ["pancake-products-staged"] });
      qc.invalidateQueries({ queryKey: ["pancake-product-category-mappings"] });
    }
  }, [qc, taskQuery.data?.status]);

  const startSyncMutation = useMutation({
    mutationFn: startPancakeProductSync,
    onSuccess: (result) => setTaskId(result.task_id),
  });

  const approveMutation = useMutation({
    mutationFn: approvePancakeProduct,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["pancake-products-staged"] });
      qc.invalidateQueries({ queryKey: ["admin-products"] });
    },
  });

  const bulkApproveMutation = useMutation({
    mutationFn: bulkApprovePancakeProducts,
    onSuccess: () => {
      setSelectedIds(new Set());
      qc.invalidateQueries({ queryKey: ["pancake-products-staged"] });
      qc.invalidateQueries({ queryKey: ["admin-products"] });
    },
  });

  const saveMappingMutation = useMutation({
    mutationFn: savePancakeProductCategoryMappings,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["pancake-product-category-mappings"] });
      qc.invalidateQueries({ queryKey: ["pancake-products-staged"] });
    },
  });

  const stats = stagedQuery.data?.stats || { total: 0, ready: 0, pending_mapping: 0, published: 0, error: 0 };
  const rows = useMemo(() => stagedQuery.data?.items || [], [stagedQuery.data?.items]);
  const readyRows = rows.filter((item) => item.status === "ready");
  const allReadySelected = readyRows.length > 0 && readyRows.every((item) => selectedIds.has(item.id));
  const mappingBySource = new Map((mappingsQuery.data?.mappings || []).map((item) => [item.source_category_id, item]));
  const sourceCategories = mappingsQuery.data?.source_categories || [];
  const categories = categoriesQuery.data?.items || [];
  const parentCategories = categories.filter((category) => category.parent_id === null || category.level === 1);

  const selectedReadyIds = useMemo(
    () => rows.filter((item) => item.status === "ready" && selectedIds.has(item.id)).map((item) => item.id),
    [rows, selectedIds],
  );

  const toggleRow = (item: PancakeStagedProduct) => {
    if (item.status !== "ready") return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(item.id)) next.delete(item.id);
      else next.add(item.id);
      return next;
    });
  };

  const saveMapping = (sourceCategoryId: string, sourceCategoryName: string | null, categoryId: string) => {
    const parsedCategoryId = Number(categoryId);
    if (!sourceCategoryId || !parsedCategoryId) return;
    saveMappingMutation.mutate([
      {
        source_category_id: sourceCategoryId,
        source_category_name: sourceCategoryName,
        category_id: parsedCategoryId,
        is_active: true,
      },
    ]);
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-3 md:grid-cols-4">
        {[
          { label: "Tổng staging", value: stats.total, icon: Database },
          { label: "Sẵn sàng duyệt", value: stats.ready, icon: PackageCheck },
          { label: "Chờ map", value: stats.pending_mapping, icon: Link2 },
          { label: "Cần xử lý", value: stats.error, icon: AlertTriangle },
        ].map((item) => (
          <div key={item.label} className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{item.label}</p>
                <p className="mt-1 text-2xl font-black text-[#1f3f38]">{item.value}</p>
              </div>
              <item.icon className="h-5 w-5 text-[#1f6a52]" />
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
        <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold text-[#1f3f38]">
                <Layers3 className="h-5 w-5 text-[#1f6a52]" />
                Sản phẩm Pancake staging
              </h2>
              <p className="text-xs text-slate-500">Kéo về trước, map danh mục rồi duyệt xuất bản lên web.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => startSyncMutation.mutate()}
                disabled={startSyncMutation.isPending || taskQuery.data?.status === "running"}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1f6a52] px-3 py-2 text-xs font-bold text-white hover:bg-[#185340] disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${taskQuery.data?.status === "running" ? "animate-spin" : ""}`} />
                Đồng bộ sản phẩm
              </button>
              <button
                type="button"
                disabled={!selectedReadyIds.length || bulkApproveMutation.isPending}
                onClick={() => bulkApproveMutation.mutate(selectedReadyIds)}
                className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
              >
                <CheckCircle className="h-4 w-4" />
                Duyệt đã chọn ({selectedReadyIds.length})
              </button>
            </div>
          </div>

          {taskId && (
            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-800">
                  Task: {taskQuery.data?.status || "đang tải"} · Trang {taskQuery.data?.current_page || 0}/{taskQuery.data?.total_pages || 0}
                </span>
                <span>Đã xử lý {taskQuery.data?.processed || 0} · Mới {taskQuery.data?.inserted || 0} · Cập nhật {taskQuery.data?.updated || 0}</span>
              </div>
            </div>
          )}

          <div className="mt-4 flex flex-col gap-2 md:flex-row">
            <form
              className="relative flex-1"
              onSubmit={(event) => {
                event.preventDefault();
                setPage(1);
                setSearch(searchInput);
              }}
            >
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Tìm tên sản phẩm Pancake..."
                className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-[#1f6a52]"
              />
            </form>
            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as PancakeProductStatus);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold outline-none focus:border-[#1f6a52]"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="ready">Sẵn sàng duyệt</option>
              <option value="pending_mapping">Chờ map danh mục</option>
              <option value="published">Đã xuất bản</option>
              <option value="error">Cần xử lý</option>
            </select>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3 py-3">
                    <input
                      type="checkbox"
                      checked={allReadySelected}
                      onChange={() => {
                        setSelectedIds((prev) => {
                          const next = new Set(prev);
                          readyRows.forEach((item) => {
                            if (allReadySelected) next.delete(item.id);
                            else next.add(item.id);
                          });
                          return next;
                        });
                      }}
                    />
                  </th>
                  <th className="px-3 py-3">Sản phẩm</th>
                  <th className="px-3 py-3">Danh mục Pancake</th>
                  <th className="px-3 py-3">Biến thể</th>
                  <th className="px-3 py-3">Giá lẻ</th>
                  <th className="px-3 py-3">Tồn</th>
                  <th className="px-3 py-3">Trạng thái</th>
                  <th className="px-3 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stagedQuery.isLoading ? (
                  <tr>
                    <td colSpan={8} className="px-3 py-10 text-center text-slate-500">
                      Đang tải staging...
                    </td>
                  </tr>
                ) : rows.length ? rows.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(item.id)}
                        disabled={item.status !== "ready"}
                        onChange={() => toggleRow(item)}
                      />
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-bold text-slate-800">{item.name}</div>
                      <div className="font-mono text-[11px] text-slate-400">PK {item.pancake_product_id}</div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-semibold text-slate-700">{item.source_category_name || "Chưa có"}</div>
                      <div className="text-[11px] text-slate-400">{item.source_category_id || "No source category"}</div>
                    </td>
                    <td className="px-3 py-3">{item.active_variation_count}/{item.variation_count}</td>
                    <td className="px-3 py-3 font-bold text-[#1f6a52]">{money(item.retail_price_min)}</td>
                    <td className="px-3 py-3">{item.stock_total}</td>
                    <td className="px-3 py-3">
                      <span className={`inline-flex rounded-full border px-2 py-1 text-[11px] font-bold ${statusClass[item.status]}`}>
                        {statusLabel[item.status]}
                      </span>
                      {item.sync_note && <div className="mt-1 max-w-[220px] text-[11px] text-slate-500">{item.sync_note}</div>}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <button
                        type="button"
                        disabled={item.status !== "ready" || approveMutation.isPending}
                        onClick={() => approveMutation.mutate(item.id)}
                        className="rounded-lg bg-[#1f6a52] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#185340] disabled:opacity-45"
                      >
                        Duyệt
                      </button>
                    </td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan={8} className="px-3 py-10 text-center text-slate-500">
                      Chưa có sản phẩm staging. Hãy bấm Đồng bộ sản phẩm để kéo dữ liệu từ Pancake.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
            <span>Trang {stagedQuery.data?.pagination.page || 1}/{stagedQuery.data?.pagination.totalPages || 1}</span>
            <div className="flex gap-2">
              <button className="rounded-lg border px-3 py-1.5 disabled:opacity-40" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Trước</button>
              <button className="rounded-lg border px-3 py-1.5 disabled:opacity-40" disabled={page >= (stagedQuery.data?.pagination.totalPages || 1)} onClick={() => setPage((p) => p + 1)}>Sau</button>
            </div>
          </div>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="flex items-center gap-2 text-lg font-bold text-[#1f3f38]">
              <Link2 className="h-5 w-5 text-[#1f6a52]" />
              Mapping danh mục
            </h2>
            <p className="text-xs text-slate-500">Chỉ map vào danh mục cha cấp 1 để tránh sản phẩm Pancake đi nhầm nhánh con.</p>
          </div>

          <div className="mt-4 space-y-3">
            {sourceCategories.length ? sourceCategories.map((source) => {
              const existing = source.source_category_id ? mappingBySource.get(source.source_category_id) : null;
              return (
                <div key={source.source_category_id} className="rounded-lg border border-slate-200 p-3">
                  <div className="mb-2">
                    <div className="text-sm font-bold text-slate-800">{source.source_category_name || "Danh mục Pancake"}</div>
                    <div className="font-mono text-[11px] text-slate-400">{source.source_category_id}</div>
                  </div>
                  <select
                    value={existing?.category_id || ""}
                    onChange={(event) => saveMapping(source.source_category_id, source.source_category_name, event.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#1f6a52]"
                  >
                    <option value="">Chọn danh mục cha web</option>
                    {parentCategories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}{category.child_count ? ` (${category.child_count} danh mục con)` : ""}
                      </option>
                    ))}
                  </select>
                  {existing && !parentCategories.some((category) => category.id === existing.category_id) && (
                    <p className="mt-2 text-[11px] font-semibold text-amber-600">
                      Mapping cũ đang trỏ vào danh mục con. Vui lòng chọn lại danh mục cha.
                    </p>
                  )}
                </div>
              );
            }) : (
              <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
                Sau khi đồng bộ staging, danh mục Pancake sẽ xuất hiện ở đây để map.
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
