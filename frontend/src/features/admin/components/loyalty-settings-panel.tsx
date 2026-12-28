"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Award, CheckCircle2, Coins, Save } from "lucide-react";
import { getSystemSettings, updateSystemSettings } from "../api/admin.api";

const TIERS = [
  { key: "bronze", label: "Hạng Đồng", badge: "bg-amber-100 text-amber-800 border-amber-300", dot: "bg-amber-600" },
  { key: "silver", label: "Hạng Bạc", badge: "bg-slate-100 text-slate-700 border-slate-300", dot: "bg-slate-500" },
  { key: "diamond", label: "Hạng Kim Cương", badge: "bg-sky-100 text-sky-800 border-sky-300", dot: "bg-sky-500" },
] as const;

export default function LoyaltySettingsPanel() {
  const qc = useQueryClient();
  const [vndPerPoint, setVndPerPoint] = useState("10000");
  const [pointsPerUnit, setPointsPerUnit] = useState("1");
  const [bronzeMin, setBronzeMin] = useState("0");
  const [silverMin, setSilverMin] = useState("100");
  const [diamondMin, setDiamondMin] = useState("500");
  const [startAt, setStartAt] = useState("");
  const [savedMsg, setSavedMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const { data: settings, isLoading } = useQuery({
    queryKey: ["admin-settings"],
    queryFn: getSystemSettings,
  });

  useEffect(() => {
    if (!settings) return;
    setVndPerPoint(settings.LOYALTY_VND_PER_POINT || "10000");
    setPointsPerUnit(settings.LOYALTY_POINTS_PER_UNIT || "1");
    setBronzeMin(settings.LOYALTY_TIER_BRONZE_MIN || "0");
    setSilverMin(settings.LOYALTY_TIER_SILVER_MIN || "100");
    setDiamondMin(settings.LOYALTY_TIER_DIAMOND_MIN || "500");
    setStartAt(settings.LOYALTY_START_AT || "");
  }, [settings]);

  const saveMutation = useMutation({
    mutationFn: updateSystemSettings,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-settings"] });
      qc.invalidateQueries({ queryKey: ["public-system-settings"] });
      setErrorMsg("");
      setSavedMsg("Đã lưu thiết lập điểm tích lũy và hạng thành viên.");
    },
    onError: (err: Error) => {
      setSavedMsg("");
      setErrorMsg(err.message || "Không lưu được cấu hình.");
    },
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const vnd = Number(vndPerPoint);
    const pts = Number(pointsPerUnit);
    const b = Number(bronzeMin);
    const s = Number(silverMin);
    const d = Number(diamondMin);

    if (!Number.isFinite(vnd) || vnd <= 0) {
      setErrorMsg("Số tiền quy đổi phải lớn hơn 0.");
      return;
    }
    if (!Number.isFinite(pts) || pts < 0) {
      setErrorMsg("Số điểm cộng không hợp lệ.");
      return;
    }
    if (s <= b || d <= s) {
      setErrorMsg("Mốc điểm phải tăng dần: Đồng < Bạc < Kim Cương.");
      return;
    }

    setSavedMsg("");
    setErrorMsg("");
    saveMutation.mutate({
      LOYALTY_VND_PER_POINT: String(Math.round(vnd)),
      LOYALTY_POINTS_PER_UNIT: String(Math.round(pts)),
      LOYALTY_TIER_BRONZE_MIN: String(Math.round(b)),
      LOYALTY_TIER_SILVER_MIN: String(Math.round(s)),
      LOYALTY_TIER_DIAMOND_MIN: String(Math.round(d)),
      LOYALTY_START_AT: startAt.trim(),
    });
  };

  if (isLoading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
        Đang tải cấu hình điểm & hạng...
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div>
        <h3 className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <Award className="h-5 w-5 text-[#1f6a52]" />
          Thiết lập Điểm tích lũy & Hạng thành viên
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          Điểm chỉ được cộng khi admin xác nhận đơn hàng sang trạng thái <strong>Hoàn thành</strong>.
        </p>
      </div>

      {/* Quy đổi điểm */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
          <Coins className="h-4 w-4 text-amber-600" />
          Quy tắc cộng điểm khi hoàn thành đơn
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1 text-xs font-semibold text-slate-600">
            Mỗi số tiền chi tiêu (VNĐ)
            <input
              type="number"
              min={1}
              value={vndPerPoint}
              onChange={(e) => setVndPerPoint(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-[#1f6a52]"
            />
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-600">
            Số điểm được cộng
            <input
              type="number"
              min={0}
              value={pointsPerUnit}
              onChange={(e) => setPointsPerUnit(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-[#1f6a52]"
            />
          </label>
        </div>
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
          Ví dụ: khách hoàn thành đơn <strong>{(Number(vndPerPoint || 0) * 10).toLocaleString("vi-VN")}đ</strong> sẽ được
          cộng <strong>{Math.floor(10 * Number(pointsPerUnit || 0)).toLocaleString("vi-VN")} điểm</strong>.
        </p>
        <div className="pt-1">
          <label className="block space-y-1 text-xs font-semibold text-slate-600">
            Bắt đầu tính điểm từ thời điểm (để trống = tính tất cả đơn hoàn thành)
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="datetime-local"
                value={startAt}
                onChange={(e) => setStartAt(e.target.value)}
                className="w-full max-w-xs rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-[#1f6a52]"
              />
              {startAt ? (
                <button
                  type="button"
                  onClick={() => setStartAt("")}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Xóa mốc
                </button>
              ) : null}
            </div>
          </label>
        </div>
      </div>

      {/* Các hạng thành viên */}
      <div className="space-y-3">
        <div className="text-sm font-bold text-slate-800">Mốc điểm lên hạng thành viên</div>
        <div className="grid gap-3 md:grid-cols-3">
          {TIERS.map((tier) => {
            const val = tier.key === "bronze" ? bronzeMin : tier.key === "silver" ? silverMin : diamondMin;
            const setter = tier.key === "bronze" ? setBronzeMin : tier.key === "silver" ? setSilverMin : setDiamondMin;
            return (
              <div key={tier.key} className="rounded-xl border border-slate-200 p-4 space-y-2.5">
                <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold ${tier.badge}`}>
                  <span className={`h-2 w-2 rounded-full ${tier.dot}`} />
                  {tier.label}
                </span>
                <label className="block space-y-1 text-xs font-semibold text-slate-600">
                  Điểm tối thiểu
                  <input
                    type="number"
                    min={0}
                    value={val}
                    onChange={(e) => setter(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-[#1f6a52]"
                  />
                </label>
              </div>
            );
          })}
        </div>
      </div>

      {errorMsg ? <p className="text-xs font-semibold text-rose-600">{errorMsg}</p> : null}
      {savedMsg ? (
        <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
          <CheckCircle2 className="h-4 w-4" />
          {savedMsg}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={saveMutation.isPending}
        className="inline-flex items-center gap-2 rounded-xl bg-[#1f6a52] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#16513e] disabled:opacity-60"
      >
        <Save className="h-4 w-4" />
        {saveMutation.isPending ? "Đang lưu..." : "Lưu cấu hình"}
      </button>
    </form>
  );
}
