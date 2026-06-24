"use client";

import { useState, useMemo, useRef, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  listAdminCategories,
  getAdminCategoryStats,
  createAdminCategory,
  updateAdminCategory,
  deleteAdminCategory,
} from "../api/admin.api";
import type { AdminCategory, AdminCategoryStats } from "../types/admin.types";
import {
  Plus,
  Folder,
  FolderOpen,
  ChevronDown,
  ChevronRight,
  GripVertical,
  X,
  Search,
  Activity,
  Layers,
  Tag,
  Clock,
  Trash2,
  Eye,
  EyeOff,
  BarChart2,
  FileText,
  AlertCircle,
  AlertTriangle
} from "lucide-react";

// Form input validation schema
const categorySchema = z.object({
  name: z.string().min(2, "Tên danh mục tối thiểu 2 ký tự"),
  parent_id: z.union([z.string(), z.number()]).nullable().optional(),
  description: z.string().optional(),
});

type CategoryFormInput = z.input<typeof categorySchema>;

interface CategoryNode {
  id: number;
  name: string;
  slug: string;
  parent_id: number | null;
  level: number;
  product_count: number;
  child_count: number;
  created_at: string;
  is_active: boolean;
  children: CategoryNode[];
}

export default function CategoryManagementPanel() {
  const qc = useQueryClient();

  // Component UI States
  const [activeTab, setActiveTab] = useState<"structure" | "analytics">("structure");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  
  // Expanded nodes state (contains category IDs that are expanded in tree view)
  const [expandedNodes, setExpandedNodes] = useState<Set<number>>(new Set());

  // Modal form states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<AdminCategory | null>(null);

  // Selected Detail Category ID
  const [detailCategoryId, setDetailCategoryId] = useState<number | null>(null);

  // Bulk action selection states
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<Set<number>>(new Set());

  // Drag and Drop state
  const [draggedId, setDraggedId] = useState<number | null>(null);
  const [dragOverId, setDragOverId] = useState<number | null>(null);

  // Deletion Modal state
  const [deleteModal, setDeleteModal] = useState<{
    isOpen: boolean;
    id: number | null;
    name: string;
    isBulk: boolean;
  }>({
    isOpen: false,
    id: null,
    name: "",
    isBulk: false,
  });

  // Queries
  const categoriesQuery = useQuery({
    queryKey: ["admin-categories-crm"],
    queryFn: () => listAdminCategories({ page: 1, limit: 300, search: "", is_active: "all" }),
  });

  const statsQuery = useQuery({
    queryKey: ["admin-category-stats"],
    queryFn: () => getAdminCategoryStats(),
  });

  const rawCategories = categoriesQuery.data?.items || [];
  const stats = statsQuery.data;

  // React Hook Form initialization
  const categoryForm = useForm<CategoryFormInput>({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      name: "",
      parent_id: "",
      description: "",
    },
  });

  // Automatically expand top-level categories on load if any
  useEffect(() => {
    if (rawCategories.length > 0 && expandedNodes.size === 0) {
      const topLevelIds = rawCategories
        .filter((c) => c.parent_id === null)
        .map((c) => c.id);
      setExpandedNodes(new Set(topLevelIds));
    }
  }, [rawCategories]);

  // Mutations
  const createMutation = useMutation({
    mutationFn: (values: any) => createAdminCategory(values),
    onSuccess: async () => {
      closeFormModal();
      await qc.invalidateQueries({ queryKey: ["admin-categories-crm"] });
      await qc.invalidateQueries({ queryKey: ["admin-category-stats"] });
    },
    onError: (err: any) => {
      alert("Lỗi khi thêm danh mục: " + (err.response?.data?.message || err.message));
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: any }) => updateAdminCategory(id, payload),
    onSuccess: async () => {
      closeFormModal();
      await qc.invalidateQueries({ queryKey: ["admin-categories-crm"] });
      await qc.invalidateQueries({ queryKey: ["admin-category-stats"] });
    },
    onError: (err: any) => {
      alert("Lỗi khi cập nhật danh mục: " + (err.response?.data?.message || err.message));
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteAdminCategory(id),
    onSuccess: async () => {
      setDeleteModal({ isOpen: false, id: null, name: "", isBulk: false });
      await qc.invalidateQueries({ queryKey: ["admin-categories-crm"] });
      await qc.invalidateQueries({ queryKey: ["admin-category-stats"] });
    },
    onError: (err: any) => {
      alert("Không thể ẩn/xóa danh mục: " + (err.response?.data?.message || err.message));
    }
  });

  // Bulk Mutations
  const bulkToggleStatusMutation = useMutation({
    mutationFn: async ({ ids, is_active }: { ids: number[]; is_active: boolean }) => {
      return Promise.all(
        ids.map((id) => {
          const cat = rawCategories.find((c) => c.id === id);
          if (!cat) return Promise.resolve();
          return updateAdminCategory(id, { name: cat.name, is_active });
        })
      );
    },
    onSuccess: async () => {
      setSelectedCategoryIds(new Set());
      await qc.invalidateQueries({ queryKey: ["admin-categories-crm"] });
      await qc.invalidateQueries({ queryKey: ["admin-category-stats"] });
      alert("Cập nhật hàng loạt thành công!");
    },
    onError: (err: any) => {
      alert("Lỗi thao tác hàng loạt: " + err.message);
    }
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: async (ids: number[]) => {
      return Promise.all(ids.map((id) => deleteAdminCategory(id)));
    },
    onSuccess: async () => {
      setSelectedCategoryIds(new Set());
      setDeleteModal({ isOpen: false, id: null, name: "", isBulk: false });
      await qc.invalidateQueries({ queryKey: ["admin-categories-crm"] });
      await qc.invalidateQueries({ queryKey: ["admin-category-stats"] });
      alert("Ẩn/Xóa hàng loạt thành công!");
    },
    onError: (err: any) => {
      alert("Lỗi khi ẩn/xóa hàng loạt (Kiểm tra xem danh mục có danh mục con hoặc sản phẩm không): " + err.message);
    }
  });

  const executeDelete = async () => {
    if (deleteModal.isBulk) {
      const ids = Array.from(selectedCategoryIds);
      bulkDeleteMutation.mutate(ids);
    } else if (deleteModal.id !== null) {
      deleteMutation.mutate(deleteModal.id);
      if (detailCategoryId === deleteModal.id) {
        setDetailCategoryId(null);
      }
    }
  };

  const toggleStatusMutation = useMutation({
    mutationFn: ({ id, is_active }: { id: number; is_active: boolean }) => {
      const cat = rawCategories.find((c) => c.id === id);
      return updateAdminCategory(id, { name: cat?.name || "", is_active });
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["admin-categories-crm"] });
      await qc.invalidateQueries({ queryKey: ["admin-category-stats"] });
    },
    onError: (err: any) => {
      alert("Lỗi khi thay đổi trạng thái danh mục: " + (err.response?.data?.message || err.message));
    }
  });

  // Build Hierarchy Tree
  const categoryTree = useMemo(() => {
    const map = new Map<number, CategoryNode>();
    const roots: CategoryNode[] = [];

    // Filter categories based on search input & status selection
    const matchedCategories = rawCategories.filter((cat) => {
      const matchesSearch = cat.name.toLowerCase().includes(search.toLowerCase()) || cat.slug.toLowerCase().includes(search.toLowerCase());
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && cat.is_active !== false) ||
        (statusFilter === "inactive" && cat.is_active === false);
      return matchesSearch && matchesStatus;
    });

    // Create custom node structure
    matchedCategories.forEach((cat) => {
      map.set(cat.id, {
        id: cat.id,
        name: cat.name,
        slug: cat.slug,
        parent_id: cat.parent_id,
        level: cat.level,
        product_count: cat.product_count ?? 0,
        child_count: cat.child_count ?? 0,
        created_at: cat.created_at || "",
        is_active: cat.is_active !== false,
        children: [],
      });
    });

    // Build tree
    matchedCategories.forEach((cat) => {
      const node = map.get(cat.id);
      if (!node) return;
      if (cat.parent_id) {
        const parentNode = map.get(cat.parent_id);
        if (parentNode) {
          parentNode.children.push(node);
        } else {
          // If parent is not inside filtered list, treat as root node
          roots.push(node);
        }
      } else {
        roots.push(node);
      }
    });

    return roots;
  }, [rawCategories, search, statusFilter]);

  // Selected Category Detail Object
  const selectedCategory = useMemo(() => {
    if (!detailCategoryId) return null;
    return rawCategories.find((item) => item.id === detailCategoryId) || null;
  }, [detailCategoryId, rawCategories]);

  // Tree height helper (max height of node subtrees)
  const getSubtreeHeight = (nodeId: number): number => {
    const directChildren = rawCategories.filter((c) => c.parent_id === nodeId);
    if (directChildren.length === 0) return 0;
    return 1 + Math.max(...directChildren.map((c) => getSubtreeHeight(c.id)));
  };

  // Drag and Drop event handlers
  const handleDragStart = (e: React.DragEvent, id: number) => {
    setDraggedId(id);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: React.DragEvent, id: number) => {
    e.preventDefault();
    if (draggedId !== id) {
      setDragOverId(id);
    }
  };

  const handleDragLeave = () => {
    setDragOverId(null);
  };

  const handleDrop = async (e: React.DragEvent, targetId: number | null) => {
    e.preventDefault();
    setDragOverId(null);
    if (draggedId === null || draggedId === targetId) return;

    const draggedNode = rawCategories.find((c) => c.id === draggedId);
    if (!draggedNode) return;

    // Check circular reference: targetId cannot be a descendant of draggedId
    let isCircular = false;
    let tempId: number | null = targetId;
    while (tempId !== null) {
      if (tempId === draggedId) {
        isCircular = true;
        break;
      }
      const parentNode = rawCategories.find((c) => c.id === tempId);
      tempId = parentNode ? parentNode.parent_id : null;
    }

    if (isCircular) {
      alert("Không thể kéo danh mục cha vào danh mục con của chính nó!");
      return;
    }

    // Check level constraint: targetNode's level + 1 + draggedSubtreeHeight <= 3
    let targetLevel = 0;
    if (targetId !== null) {
      const targetNode = rawCategories.find((c) => c.id === targetId);
      targetLevel = targetNode ? targetNode.level : 0;
    }

    const subtreeHeight = getSubtreeHeight(draggedId);
    const newLevel = targetLevel + 1;

    if (newLevel + subtreeHeight > 3) {
      alert(`Không thể thực hiện! Cấp độ danh mục sau khi chuyển sẽ là ${newLevel + subtreeHeight} (Vượt quá giới hạn tối đa 3 cấp).`);
      return;
    }

    // Call update API
    updateMutation.mutate({
      id: draggedId,
      payload: {
        name: draggedNode.name,
        parent_id: targetId,
      },
    });
  };

  // Checkbox helpers
  const handleToggleSelectCategory = (id: number) => {
    const nextSelected = new Set(selectedCategoryIds);
    if (nextSelected.has(id)) {
      nextSelected.delete(id);
    } else {
      nextSelected.add(id);
    }
    setSelectedCategoryIds(nextSelected);
  };

  const handleSelectAll = () => {
    if (selectedCategoryIds.size === categoryTree.length) {
      setSelectedCategoryIds(new Set());
    } else {
      setSelectedCategoryIds(new Set(rawCategories.map((c) => c.id)));
    }
  };

  // Toggle Collapse/Expand in Tree View
  const toggleExpand = (id: number) => {
    const nextExpanded = new Set(expandedNodes);
    if (nextExpanded.has(id)) {
      nextExpanded.delete(id);
    } else {
      nextExpanded.add(id);
    }
    setExpandedNodes(nextExpanded);
  };

  // Modal form operations
  const openFormModal = (category: AdminCategory | null = null) => {
    setEditingCategory(category);
    if (category) {
      categoryForm.setValue("name", category.name);
      categoryForm.setValue("parent_id", category.parent_id ?? "");
      categoryForm.setValue("description", category.description || "");
    } else {
      categoryForm.reset({
        name: "",
        parent_id: "",
        description: "",
      });
    }
    setIsModalOpen(true);
  };

  const closeFormModal = () => {
    setIsModalOpen(false);
    setEditingCategory(null);
    categoryForm.reset();
  };

  const onSubmit = (data: CategoryFormInput) => {
    const parentVal = data.parent_id === "" || data.parent_id === "0" ? null : Number(data.parent_id);
    const payload = {
      name: data.name,
      parent_id: parentVal,
      description: data.description,
    };

    if (editingCategory) {
      updateMutation.mutate({ id: editingCategory.id, payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  // List of valid parent categories to select in form (excludes editing node and its descendants to avoid circular loops, level must be < 3)
  const availableParents = useMemo(() => {
    return rawCategories.filter((c) => {
      if (c.level >= 3) return false;
      if (editingCategory) {
        if (c.id === editingCategory.id) return false;
        // Exclude descendants
        let isDescendant = false;
        let tempId: number | null = c.parent_id;
        while (tempId !== null) {
          if (tempId === editingCategory.id) {
            isDescendant = true;
            break;
          }
          const parentNode = rawCategories.find((node) => node.id === tempId);
          tempId = parentNode ? parentNode.parent_id : null;
        }
        if (isDescendant) return false;
      }
      return true;
    });
  }, [rawCategories, editingCategory]);

  // Recursively render tree row
  const renderTreeRow = (node: CategoryNode, depth = 0) => {
    const isExpanded = expandedNodes.has(node.id);
    const hasChildren = node.children.length > 0;
    const isSelected = selectedCategoryIds.has(node.id);

    return (
      <div key={node.id} className="space-y-1">
        {/* ROW CONTAINER */}
        <div
          draggable
          onDragStart={(e) => handleDragStart(e, node.id)}
          onDragOver={(e) => handleDragOver(e, node.id)}
          onDragLeave={handleDragLeave}
          onDrop={(e) => handleDrop(e, node.id)}
          className={`group flex items-center justify-between rounded-xl border border-slate-100 bg-white px-4 py-3 shadow-sm transition-all hover:shadow-md ${
            dragOverId === node.id ? "bg-emerald-50 border-emerald-300 ring-2 ring-emerald-100" : ""
          }`}
          style={{ marginLeft: `${depth * 24}px` }}
        >
          <div className="flex flex-1 items-center gap-3">
            {/* Grab Handle */}
            <div className="cursor-grab text-slate-300 active:cursor-grabbing group-hover:text-slate-400">
              <GripVertical className="h-4 w-4" />
            </div>

            {/* Checkbox */}
            <input
              type="checkbox"
              checked={isSelected}
              onChange={() => handleToggleSelectCategory(node.id)}
              className="rounded border-slate-300 text-[#12372d] focus:ring-[#12372d] h-4 w-4"
            />

            {/* Expander Icon */}
            <button
              type="button"
              onClick={() => toggleExpand(node.id)}
              className={`flex h-6 w-6 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 ${
                !hasChildren ? "invisible" : ""
              }`}
            >
              {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </button>

            {/* Folder Icon */}
            <div className="text-slate-400">
              {hasChildren ? (
                isExpanded ? <FolderOpen className="h-5 w-5 text-emerald-600" /> : <Folder className="h-5 w-5 text-emerald-500" />
              ) : (
                <Tag className="h-4 w-4 text-slate-400" />
              )}
            </div>

            {/* Detail Click trigger */}
            <div className="flex-1 cursor-pointer" onClick={() => setDetailCategoryId(node.id)}>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-slate-800 hover:text-[#1f6a52]">{node.name}</span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                  Cấp {node.level}
                </span>
                {node.product_count === 0 && (
                  <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-500 flex items-center gap-0.5">
                    <AlertCircle className="h-3 w-3" /> Rỗng
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Slug: {node.slug} • Có {node.product_count} sản phẩm
              </p>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex items-center gap-1.5">
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                node.is_active
                  ? "bg-green-100 text-green-700"
                  : "bg-rose-50 text-rose-600"
              }`}
            >
              {node.is_active ? "Đang bán" : "Đã ẩn"}
            </span>

            <button
              type="button"
              onClick={() => openFormModal(node)}
              className="text-xs font-bold text-slate-600 hover:text-[#12372d] border border-slate-200 rounded-lg px-2.5 py-1.5 hover:bg-slate-50 shadow-sm bg-white"
            >
              Sửa
            </button>
            <button
              type="button"
              onClick={() =>
                toggleStatusMutation.mutate({ id: node.id, is_active: !node.is_active })
              }
              className={`rounded-lg border p-1.5 transition-all ${
                node.is_active
                  ? "border-amber-100 text-amber-600 hover:bg-amber-50"
                  : "border-emerald-100 text-emerald-600 hover:bg-emerald-50"
              }`}
              title={node.is_active ? "Tạm ẩn danh mục" : "Hiện danh mục"}
            >
              {node.is_active ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setDeleteModal({
                  isOpen: true,
                  id: node.id,
                  name: node.name,
                  isBulk: false,
                });
              }}
              className="rounded-lg border border-rose-100 text-rose-600 hover:bg-rose-50 p-1.5 transition-all"
              title="Xóa danh mục"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* RENDER CHILDREN */}
        {hasChildren && isExpanded && (
          <div className="space-y-2">
            {node.children.map((child) => renderTreeRow(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <section className="space-y-6">
      
      {/* 1. TOP KPI DASHBOARD CARDS */}
      <article className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="relative overflow-hidden rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition-all hover:shadow-md">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Tổng Danh Mục</span>
          <p className="mt-2 text-xl font-extrabold text-slate-900">{stats?.totalCategories ?? "..."}</p>
          <div className="absolute bottom-0 left-0 h-1 w-full bg-slate-300"></div>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-emerald-100 bg-white p-4 shadow-sm transition-all hover:shadow-md">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Danh Mục Cha (Cấp 1)</span>
          <p className="mt-2 text-xl font-extrabold text-slate-900">{stats?.parentCategories ?? "..."}</p>
          <div className="absolute bottom-0 left-0 h-1 w-full bg-[#12372d]"></div>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-blue-100 bg-white p-4 shadow-sm transition-all hover:shadow-md">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Danh Mục Con (Cấp 2/3)</span>
          <p className="mt-2 text-xl font-extrabold text-slate-900">{stats?.childCategories ?? "..."}</p>
          <div className="absolute bottom-0 left-0 h-1 w-full bg-blue-500"></div>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-rose-100 bg-white p-4 shadow-sm transition-all hover:shadow-md">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Danh Mục Trống (Không SP)</span>
          <p className="mt-2 text-xl font-extrabold text-rose-600">{stats?.emptyCategories ?? "..."}</p>
          <div className="absolute bottom-0 left-0 h-1 w-full bg-rose-400"></div>
        </div>
      </article>

      {/* 2. MENU TAB SWITCHER & ACTIONS */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-3">
        <div className="flex gap-2 bg-slate-50 p-1.5 rounded-xl border border-slate-100">
          <button
            onClick={() => setActiveTab("structure")}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-all ${
              activeTab === "structure"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            Cấu trúc phân cấp (Tree)
          </button>
          <button
            onClick={() => setActiveTab("analytics")}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-all ${
              activeTab === "analytics"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            <BarChart2 className="h-3.5 w-3.5" />
            Báo cáo hiệu năng
          </button>
        </div>

        <button
          onClick={() => openFormModal()}
          className="inline-flex items-center gap-2 rounded-xl bg-[#12372d] px-4 py-2.5 text-xs font-bold text-white shadow hover:bg-[#18523f] transition-all"
        >
          <Plus className="h-4 w-4" />
          Thêm Danh Mục
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-4">
        {/* MAIN AREA */}
        <article className="xl:col-span-3 space-y-4">
          
          {/* TAB 1: TREE STRUCTURE */}
          {activeTab === "structure" && (
            <div className="space-y-4">
              {/* FILTERS & SEARCH */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-64">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                    <Search className="h-4 w-4" />
                  </span>
                  <input
                    type="text"
                    placeholder="Tìm theo tên danh mục, slug..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-4 text-xs font-medium text-slate-800 outline-none focus:border-[#12372d] shadow-sm"
                  />
                </div>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as any)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 outline-none focus:border-[#12372d] shadow-sm cursor-pointer"
                >
                  <option value="all">Tất cả trạng thái</option>
                  <option value="active">Đang bán</option>
                  <option value="inactive">Đã ẩn</option>
                </select>
              </div>

              {/* BULK ACTIONS BOX */}
              {selectedCategoryIds.size > 0 && (
                <div className="flex items-center justify-between rounded-xl bg-slate-50 border border-slate-100 p-3 shadow-inner">
                  <span className="text-xs text-slate-600">
                    Đã chọn <strong className="text-emerald-600">{selectedCategoryIds.size}</strong> danh mục
                  </span>
                  <div className="flex gap-2">
                    <button
                      onClick={() => bulkToggleStatusMutation.mutate({ ids: Array.from(selectedCategoryIds), is_active: true })}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 border border-emerald-100 rounded-lg px-2.5 py-1.5 hover:bg-emerald-50 bg-white"
                    >
                      <Eye className="h-3 w-3" /> Hiện hiển thị
                    </button>
                    <button
                      onClick={() => bulkToggleStatusMutation.mutate({ ids: Array.from(selectedCategoryIds), is_active: false })}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 border border-slate-200 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 bg-white"
                    >
                      <EyeOff className="h-3 w-3" /> Ẩn hiển thị
                    </button>
                    <button
                      onClick={() => {
                        setDeleteModal({
                          isOpen: true,
                          id: null,
                          name: `${selectedCategoryIds.size} danh mục đã chọn`,
                          isBulk: true,
                        });
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-500 border border-rose-100 rounded-lg px-2.5 py-1.5 hover:bg-rose-50 bg-white"
                    >
                      <Trash2 className="h-3 w-3" /> Xóa/Ẩn
                    </button>
                  </div>
                </div>
              )}

              {/* TREE ROW LIST */}
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => handleDrop(e, null)} // Drop to root space
                className="rounded-2xl border border-slate-100 bg-slate-50/50 p-4 space-y-3 min-h-[300px]"
              >
                {categoryTree.length > 0 ? (
                  categoryTree.map((node) => renderTreeRow(node))
                ) : (
                  <div className="flex flex-col items-center justify-center py-20 text-center text-slate-400">
                    <Layers className="h-10 w-10 text-slate-300 mb-2 stroke-1" />
                    <span className="text-xs font-semibold">Không tìm thấy danh mục nào.</span>
                    <p className="text-[10px] text-slate-400 mt-1">
                      Kéo thả danh mục lên vùng trống của khung này để đưa về danh mục cấp 1 (Root).
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: ANALYTICS PERFORMANCE */}
          {activeTab === "analytics" && (
            <div className="rounded-2xl border border-slate-100 bg-white p-5 space-y-4 shadow-sm">
              <div>
                <h3 className="text-sm font-extrabold text-slate-800 uppercase tracking-wider">Phân tích hiệu suất sản phẩm theo danh mục</h3>
                <p className="text-xs text-slate-400 mt-0.5">Xếp hạng danh mục có lượng sản phẩm nhiều nhất.</p>
              </div>

              <div className="space-y-4">
                {rawCategories.length > 0 ? (
                  [...rawCategories]
                    .sort((a, b) => (b.product_count ?? 0) - (a.product_count ?? 0))
                    .map((cat) => {
                      const totalProducts = rawCategories.reduce((sum, c) => sum + (c.product_count ?? 0), 0) || 1;
                      const count = cat.product_count ?? 0;
                      const percentage = Math.round((count / totalProducts) * 100);

                      return (
                        <div key={cat.id} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-slate-700">{cat.name}</span>
                            <span className="text-slate-500 font-medium">
                              {count} sản phẩm ({percentage}%)
                            </span>
                          </div>
                          <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-emerald-600 rounded-full"
                              style={{ width: `${percentage}%` }}
                            ></div>
                          </div>
                        </div>
                      );
                    })
                ) : (
                  <p className="text-xs text-slate-500 text-center py-10">Chưa có dữ liệu phân tích.</p>
                )}
              </div>
            </div>
          )}
        </article>

        {/* RIGHT DRAWER: DETAIL PANEL */}
        <aside className="xl:col-span-1">
          {selectedCategory ? (
            <div className="sticky top-4 space-y-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <span className="text-sm font-bold text-slate-800 uppercase tracking-wider">Hồ Sơ Danh Mục</span>
                <button
                  onClick={() => setDetailCategoryId(null)}
                  className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Core description */}
              <div className="flex flex-col items-center py-2 text-center border-b border-slate-100">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 shadow-inner">
                  <Tag className="h-6 w-6" />
                </div>
                <h3 className="mt-3 text-base font-extrabold text-slate-900">{selectedCategory.name}</h3>
                <p className="text-xs text-slate-400 mt-0.5">Slug: {selectedCategory.slug}</p>

                <span
                  className={`mt-3 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    selectedCategory.is_active !== false
                      ? "bg-green-100 text-green-700"
                      : "bg-rose-50 text-rose-600"
                  }`}
                >
                  {selectedCategory.is_active !== false ? "Kích hoạt" : "Đã ẩn"}
                </span>
              </div>

              {/* Stats parameters */}
              <div className="space-y-3 pt-2 text-xs text-slate-600">
                <div className="flex justify-between py-1 border-b border-slate-50">
                  <span>Số lượng sản phẩm trực tiếp:</span>
                  <strong className="text-slate-900">{selectedCategory.product_count ?? 0}</strong>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-50">
                  <span>Số lượng danh mục con:</span>
                  <strong className="text-slate-900">{selectedCategory.child_count ?? 0}</strong>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-50">
                  <span>Cấp độ cấu trúc:</span>
                  <strong className="text-slate-900">Cấp {selectedCategory.level}</strong>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-50">
                  <span>Ngày tạo lập:</span>
                  <strong className="text-slate-900 flex items-center gap-1">
                    <Clock className="h-3 w-3 text-slate-400" />
                    {selectedCategory.created_at ? new Date(selectedCategory.created_at).toLocaleDateString("vi-VN") : "N/A"}
                  </strong>
                </div>
                <div className="py-2 space-y-1">
                  <span className="text-slate-400 font-semibold uppercase text-[10px] tracking-wider">Mô tả:</span>
                  <p className="text-slate-700 bg-slate-50 p-2.5 rounded-xl border border-slate-100 leading-relaxed min-h-16">
                    {selectedCategory.description || "Không có mô tả cho danh mục này."}
                  </p>
                </div>

                {/* Quick actions */}
                <div className="pt-3 border-t border-slate-100 flex gap-2">
                  <button
                    onClick={() => openFormModal(selectedCategory)}
                    className="flex-1 rounded-xl bg-slate-900 text-white font-bold text-xs py-2.5 text-center shadow hover:bg-slate-800"
                  >
                    Chỉnh sửa
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      toggleStatusMutation.mutate({ id: selectedCategory.id, is_active: !selectedCategory.is_active })
                    }
                    className={`rounded-xl border p-2.5 transition-all ${
                      selectedCategory.is_active
                        ? "border-amber-100 text-amber-600 bg-amber-50/30 hover:bg-amber-50"
                        : "border-emerald-100 text-emerald-600 bg-emerald-50/30 hover:bg-emerald-50"
                    }`}
                    title={selectedCategory.is_active ? "Tạm ẩn danh mục" : "Hiện danh mục"}
                  >
                    {selectedCategory.is_active ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                  <button
                    onClick={() => {
                      setDeleteModal({
                        isOpen: true,
                        id: selectedCategory.id,
                        name: selectedCategory.name,
                        isBulk: false,
                      });
                    }}
                    className="rounded-xl border border-rose-100 bg-rose-50 text-rose-600 p-2.5 hover:bg-rose-100"
                    title="Xóa danh mục"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="hidden xl:flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 p-10 text-center text-slate-400 h-64 bg-slate-50/20">
              <FileText className="h-8 w-8 text-slate-300 mb-2 stroke-1" />
              <span className="text-xs font-semibold">Chọn một danh mục để xem thông tin chi tiết.</span>
            </div>
          )}
        </aside>
      </div>

      {/* 3. MODAL FOR CREATE & EDIT */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="w-[500px] rounded-2xl bg-white p-6 shadow-xl border border-slate-100">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="text-base font-extrabold text-slate-900">
                {editingCategory ? "Chỉnh sửa danh mục" : "Tạo danh mục mới"}
              </h3>
              <button
                onClick={closeFormModal}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={categoryForm.handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 block">Tên danh mục *</label>
                <input
                  type="text"
                  placeholder="Ví dụ: Mỹ phẩm, Dầu Gội..."
                  {...categoryForm.register("name")}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#12372d] focus:ring-1 focus:ring-[#12372d]"
                />
                {categoryForm.formState.errors.name && (
                  <p className="text-xs text-rose-500 mt-1">{categoryForm.formState.errors.name.message}</p>
                )}
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 block">Danh mục cha (Cấp trên)</label>
                <select
                  {...categoryForm.register("parent_id")}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#12372d] focus:ring-1 focus:ring-[#12372d] cursor-pointer"
                >
                  <option value="0">Không có (Đây là danh mục cha cao nhất)</option>
                  {availableParents.map((parent) => (
                    <option key={parent.id} value={parent.id}>
                      {parent.name} (Cấp {parent.level})
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-slate-400 mt-1 leading-relaxed">
                  Lưu ý: Hệ thống ERP của bạn giới hạn tối đa 3 cấp bậc. Các danh mục đã ở cấp 3 sẽ không thể làm danh mục cha.
                </p>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 block">Mô tả ngắn</label>
                <textarea
                  placeholder="Nhập mô tả cho nhóm hàng hóa này..."
                  rows={3}
                  {...categoryForm.register("description")}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#12372d] focus:ring-1 focus:ring-[#12372d]"
                />
              </div>

              <div className="mt-6 flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={closeFormModal}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-500 hover:bg-slate-50"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  className="rounded-xl bg-[#12372d] px-4 py-2 text-xs font-bold text-white hover:bg-[#18523f] disabled:opacity-50"
                >
                  {createMutation.isPending || updateMutation.isPending ? "Đang lưu..." : "Lưu lại"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* CUSTOM CONFIRMATION MODAL FOR DELETION */}
      {deleteModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div 
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity"
            onClick={() => setDeleteModal({ isOpen: false, id: null, name: "", isBulk: false })}
          />
          <div className="relative bg-white rounded-2xl border border-slate-100 p-6 shadow-xl max-w-md w-full space-y-4 animate-in fade-in zoom-in-95 duration-200 z-10">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-600">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-extrabold text-slate-900">
                  {deleteModal.isBulk ? "Xác nhận ẩn/xóa hàng loạt" : "Xác nhận ẩn/xóa danh mục"}
                </h3>
                <p className="text-sm text-slate-500 leading-relaxed">
                  {deleteModal.isBulk ? (
                    <>
                      Bạn có chắc chắn muốn ẩn/xóa hàng loạt <strong className="text-rose-600 font-bold">{selectedCategoryIds.size}</strong> danh mục đã chọn?
                      <span className="block mt-1 text-xs text-slate-400">Lưu ý: Chỉ danh mục không chứa sản phẩm và không chứa danh mục con mới có thể được ẩn/xóa thành công.</span>
                    </>
                  ) : (
                    <>
                      Bạn có chắc chắn muốn ẩn/xóa danh mục <strong className="text-slate-900 font-bold">"{deleteModal.name}"</strong>?
                      <span className="block mt-1 text-xs text-slate-400">Lưu ý: Chỉ danh mục không chứa sản phẩm và không chứa danh mục con mới có thể được ẩn/xóa thành công.</span>
                    </>
                  )}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteModal({ isOpen: false, id: null, name: "", isBulk: false })}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors shadow-sm"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={executeDelete}
                className="rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2.5 text-xs font-bold text-white transition-colors shadow-sm"
              >
                Xác nhận
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
