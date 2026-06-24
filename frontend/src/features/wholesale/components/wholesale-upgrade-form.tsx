"use client";

import React, { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { sendWholesaleOtp, upgradeWholesale, verifyWholesaleOtp } from "../api/wholesale.api";
import {
  ShieldCheck,
  Building,
  User,
  MapPin,
  Mail,
  Phone,
  Globe,
  Facebook,
  CheckCircle,
  AlertCircle,
  Loader2,
  Calendar,
  DollarSign,
  Briefcase
} from "lucide-react";

const LOCATION_DATA: Record<string, Record<string, string[]>> = {
  "Hà Nội": {
    "Quận Hoàn Kiếm": ["Phường Hàng Bạc", "Phường Hàng Đào", "Phường Tràng Tiền"],
    "Quận Cầu Giấy": ["Phường Dịch Vọng", "Phường Quan Hoa", "Phường Nghĩa Đô"],
    "Quận Đống Đa": ["Phường Láng Hạ", "Phường Ô Chợ Dừa", "Phường Quang Trung"],
  },
  "TP. Hồ Chí Minh": {
    "Quận 1": ["Phường Bến Nghé", "Phường Bến Thành", "Phường Đa Kao"],
    "Quận Bình Thạnh": ["Phường 15", "Phường 25", "Phường Trường Thọ"],
    "Quận Gò Vấp": ["Phường 1", "Phường 5", "Phường 10"],
  },
  "Đà Nẵng": {
    "Quận Hải Châu": ["Phường Thạch Thang", "Phường Hòa Cường Bắc", "Phường Hải Châu I"],
    "Quận Thanh Khê": ["Phường Vĩnh Trung", "Phường Tân Chính", "Phường Thạc Gián"],
  }
};

const upgradeSchema = z.object({
  store_name: z.string().min(2, "Tên cửa hàng/Công ty tối thiểu 2 ký tự"),
  business_type: z.string().optional(),
  rep_name: z.string().min(2, "Họ tên người sở hữu tối thiểu 2 ký tự"),
  rep_phone: z.string().regex(/^[0-9+]{9,15}$/, "Số điện thoại không hợp lệ"),
  rep_email: z.string().email("Email liên hệ không hợp lệ"),
  website: z.string().url("Website không đúng định dạng URL").optional().or(z.literal("")),
  facebook_page: z.string().url("Facebook Page không đúng định dạng URL").optional().or(z.literal("")),
});

type UpgradeFormValues = z.infer<typeof upgradeSchema>;

interface WholesaleUpgradeFormProps {
  userEmail: string;
  userFullName: string;
  onSuccess: () => void;
  prefillData?: any;
}

export default function WholesaleUpgradeForm({
  userEmail,
  userFullName,
  onSuccess,
  prefillData
}: WholesaleUpgradeFormProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [otpSent, setOtpSent] = useState(false);
  const [otpTimer, setOtpTimer] = useState(0);
  const [otpCode, setOtpCode] = useState("");
  const [otpError, setOtpError] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const [policyAgreed, setPolicyAgreed] = useState(false);
  const [infoAccurate, setInfoAccurate] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    trigger,
    getValues,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<UpgradeFormValues>({
    resolver: zodResolver(upgradeSchema),
    defaultValues: {
      store_name: prefillData?.store_name || "",
      business_type: prefillData?.business_type || "",
      rep_name: prefillData?.rep_name || userFullName || "",
      rep_phone: prefillData?.rep_phone || "",
      rep_email: prefillData?.rep_email || userEmail || "",
      website: prefillData?.website || "",
      facebook_page: prefillData?.facebook_page || "",
    },
  });

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (otpTimer > 0) {
      interval = setInterval(() => {
        setOtpTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [otpTimer]);

  const sendOtpMutation = useMutation({
    mutationFn: sendWholesaleOtp,
    onSuccess: () => {
      setOtpSent(true);
      setOtpTimer(60);
      setOtpError("");
      setErrorMsg("");
    },
    onError: (err: any) => {
      setOtpError(err.message || "Không thể gửi mã OTP. Vui lòng thử lại.");
    },
  });

  const verifyOtpMutation = useMutation({
    mutationFn: verifyWholesaleOtp,
    onSuccess: () => {
      setOtpError("");
      setStep(2);
    },
    onError: (err: any) => {
      setOtpError(err.message || "Mã xác thực OTP không hợp lệ.");
    },
  });

  const upgradeMutation = useMutation({
    mutationFn: upgradeWholesale,
    onSuccess: () => {
      setErrorMsg("");
      onSuccess();
    },
    onError: (err: any) => {
      setErrorMsg(err.message || "Gửi hồ sơ thất bại. Vui lòng kiểm tra lại thông tin.");
    },
  });

  const handleSendOtp = () => {
    sendOtpMutation.mutate(userEmail);
  };

  const handleNextStep1 = () => {
    if (!otpSent) {
      setOtpError("Vui lòng nhấn gửi mã OTP trước.");
      return;
    }
    if (otpCode.length !== 6) {
      setOtpError("Mã xác thực OTP phải gồm 6 chữ số.");
      return;
    }
    setOtpError("");
    verifyOtpMutation.mutate({ email: userEmail, otp_code: otpCode });
  };

  const handleNextStep2 = async () => {
    const values = getValues();
    const result = upgradeSchema.safeParse(values);
    if (!result.success) {
      result.error.issues.forEach((issue) => {
        setError(issue.path[0] as any, {
          type: "manual",
          message: issue.message,
        });
      });
      return;
    }
    clearErrors();
    setStep(3);
    setErrorMsg("");
  };



  const onSubmit = (data: UpgradeFormValues) => {
    if (!infoAccurate || !policyAgreed) {
      setErrorMsg("Bạn phải đồng ý với các cam kết và chính sách sỉ.");
      return;
    }
    setErrorMsg("");
    upgradeMutation.mutate({
      ...data,
      otp_code: otpCode,
    });
  };

  return (
    <div className="w-full bg-white rounded-3xl border border-slate-100 shadow-xl overflow-hidden transition-all duration-300">
      {/* Header */}
      <div className="bg-gradient-to-r from-[#12372d] to-[#1f6a52] px-6 py-8 text-white text-center">
        <Building className="h-10 w-10 mx-auto mb-2 opacity-90 animate-pulse" />
        <h2 className="text-2xl font-extrabold tracking-tight">Đăng Ký Khách Sỉ B2B</h2>
        <p className="mt-1.5 text-xs text-[#eef4f2] max-w-md mx-auto">
          Nâng cấp tài khoản của bạn để xem giá sỉ ưu đãi và nhận chiết khấu đại lý đặc biệt từ hệ thống.
        </p>
      </div>

      {/* Progress Tracker */}
      <div className="px-6 pt-6 pb-2 border-b border-slate-100">
        <div className="flex items-center justify-between">
          {[
            { idx: 1, label: "Xác thực Gmail", icon: ShieldCheck },
            { idx: 2, label: "Thông tin", icon: User },
            { idx: 3, label: "Cam kết", icon: CheckCircle }
          ].map((s) => {
            const isCurrent = step === s.idx;
            const isPassed = step > s.idx;
            return (
              <div key={s.idx} className="flex-1 flex flex-col items-center relative">
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-full border-2 font-bold text-xs transition-all duration-300 ${
                    isCurrent
                      ? "border-[#12372d] bg-[#12372d] text-white shadow-md shadow-[#12372d]/15 scale-105"
                      : isPassed
                      ? "border-emerald-600 bg-emerald-50 text-emerald-600"
                      : "border-slate-200 bg-slate-50 text-slate-400"
                  }`}
                >
                  {isPassed ? "✓" : s.idx}
                </div>
                <span
                  className={`mt-1.5 text-[10px] font-semibold tracking-wide text-center transition-all ${
                    isCurrent ? "text-slate-900 font-bold" : "text-slate-400"
                  }`}
                >
                  {s.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit(onSubmit)} className="p-6">
        {errorMsg && (
          <div className="mb-5 flex items-center gap-2.5 rounded-2xl border border-rose-100 bg-rose-50 p-4 text-xs font-semibold text-rose-700">
            <AlertCircle className="h-4.5 w-4.5 shrink-0" />
            <p>{errorMsg}</p>
          </div>
        )}

        {/* STEP 1: GMAIL OTP */}
        <div className={step === 1 ? "space-y-4" : "hidden"}>
            <div className="border border-slate-100 bg-slate-50/50 p-4 rounded-2xl space-y-3.5">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                <ShieldCheck className="h-4.5 w-4.5 text-[#12372d]" />
                Bước 1: Xác thực tài khoản Gmail đang đăng nhập
              </h3>
              
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Gmail đăng nhập của bạn
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    value={userEmail}
                    readOnly
                    className="w-full rounded-xl border border-slate-200 bg-slate-100 py-2.5 pl-10 pr-4 text-sm font-semibold text-slate-600 outline-none"
                  />
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  Hệ thống sẽ gửi mã xác thực OTP về hòm thư này để xác thực quyền sở hữu.
                </p>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Mã xác thực OTP (6 chữ số)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9]/g, ""))}
                    placeholder="Nhập 6 số"
                    className="max-w-[150px] text-center tracking-widest font-mono rounded-xl border border-slate-200 py-2.5 px-3 text-sm outline-none transition-all focus:border-[#12372d] focus:ring-1 focus:ring-[#e9f4f0]"
                  />
                  <button
                    type="button"
                    onClick={handleSendOtp}
                    disabled={sendOtpMutation.isPending || otpTimer > 0}
                    className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs px-4 py-2.5 disabled:opacity-50 transition-all flex items-center gap-1 shrink-0"
                  >
                    {sendOtpMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {otpTimer > 0 ? `Gửi lại sau (${otpTimer}s)` : otpSent ? "Gửi lại OTP" : "Nhận mã OTP"}
                  </button>
                </div>
                {otpError && <p className="mt-1 text-xs text-rose-600 font-semibold">{otpError}</p>}
                {otpSent && !otpError && (
                  <p className="mt-1.5 text-xs text-emerald-600 font-semibold flex items-center gap-1">
                    ✓ Mã OTP đã được gửi. Hãy kiểm tra hộp thư Gmail của bạn.
                  </p>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={handleNextStep1}
                disabled={verifyOtpMutation.isPending}
                className="rounded-xl bg-[#12372d] hover:bg-[#1f6a52] text-white font-bold text-xs px-5 py-2.5 shadow transition-all disabled:opacity-50 flex items-center gap-1.5"
              >
                {verifyOtpMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Xác thực & Tiếp tục
              </button>
            </div>
          </div>

        {/* STEP 2: BUSINESS INFORMATION */}
        <div className={step === 2 ? "space-y-4" : "hidden"}>
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5 border-b pb-2">
              <User className="h-4.5 w-4.5 text-[#12372d]" />
              Bước 2: Điền thông tin doanh nghiệp / Cửa hàng
            </h3>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Tên cửa hàng/Công ty *</label>
                <input
                  type="text"
                  {...register("store_name")}
                  placeholder="Ví dụ: Nhà thuốc Thu Bùi chi nhánh 1"
                  className="w-full rounded-xl border border-slate-200 py-2 px-3 text-sm outline-none transition-all focus:border-[#12372d]"
                />
                {errors.store_name && <p className="mt-1 text-xs text-rose-600">{errors.store_name.message}</p>}
              </div>



              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Họ tên chủ sở hữu *</label>
                <input
                  type="text"
                  {...register("rep_name")}
                  placeholder="Ví dụ: Nguyễn Văn A"
                  className="w-full rounded-xl border border-slate-200 py-2 px-3 text-sm outline-none transition-all focus:border-[#12372d]"
                />
                {errors.rep_name && <p className="mt-1 text-xs text-rose-600">{errors.rep_name.message}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Số điện thoại liên hệ *</label>
                <div className="relative">
                  <Phone className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    {...register("rep_phone")}
                    placeholder="Ví dụ: 0987654321"
                    className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none transition-all focus:border-[#12372d]"
                  />
                </div>
                {errors.rep_phone && <p className="mt-1 text-xs text-rose-600">{errors.rep_phone.message}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Email liên hệ kinh doanh *</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    {...register("rep_email")}
                    className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none transition-all focus:border-[#12372d]"
                  />
                </div>
                {errors.rep_email && <p className="mt-1 text-xs text-rose-600">{errors.rep_email.message}</p>}
              </div>
            </div>

            {/* Optional Links */}
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1 flex items-center gap-1">
                  <Globe className="h-3.5 w-3.5 text-slate-400" />
                  Website (nếu có)
                </label>
                <input
                  type="text"
                  {...register("website")}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-slate-200 py-2 px-3 text-sm outline-none transition-all focus:border-[#12372d]"
                />
                {errors.website && <p className="mt-1 text-xs text-rose-600">{errors.website.message}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1 flex items-center gap-1">
                  <Facebook className="h-3.5 w-3.5 text-slate-400" />
                  Facebook Page (nếu có)
                </label>
                <input
                  type="text"
                  {...register("facebook_page")}
                  placeholder="https://facebook.com/..."
                  className="w-full rounded-xl border border-slate-200 py-2 px-3 text-sm outline-none transition-all focus:border-[#12372d]"
                />
                {errors.facebook_page && <p className="mt-1 text-xs text-rose-600">{errors.facebook_page.message}</p>}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex justify-between">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="rounded-xl border border-slate-200 bg-white text-slate-600 font-semibold text-xs px-5 py-2.5 hover:bg-slate-50 transition-all"
              >
                Quay lại
              </button>
              <button
                type="button"
                onClick={handleNextStep2}
                className="rounded-xl bg-[#12372d] hover:bg-[#1f6a52] text-white font-bold text-xs px-5 py-2.5 shadow transition-all"
              >
                Tiếp tục
              </button>
            </div>
          </div>

        {/* STEP 3: CONFIRMATION */}
        <div className={step === 3 ? "space-y-5" : "hidden"}>
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5 border-b pb-2">
              <CheckCircle className="h-4.5 w-4.5 text-[#12372d]" />
              Bước 3: Xác nhận cam kết thông tin đăng ký
            </h3>

            <div className="rounded-2xl border border-[#dbe7e4] bg-[#f4f7f6]/40 p-4 text-xs text-slate-600 space-y-2.5 leading-relaxed">
              <p className="font-bold text-[#1f3f38] text-sm">Điều khoản đại lý & khách sỉ B2B:</p>
              <ul className="list-disc pl-4 space-y-1.5">
                <li>Chúng tôi thẩm định kỹ lưỡng thông tin để đảm bảo quyền lợi và bảo mật giá sỉ tốt nhất cho các nhà thuốc, đại lý chính thức.</li>
                <li>Tài khoản bán sỉ được cấp chỉ sử dụng cho mục đích nhập sỉ kinh doanh, không chia sẻ chính sách giá sỉ ra bên ngoài.</li>
                <li>Tất cả thông tin cung cấp phải chính xác. Phát hiện gian lận tài khoản sẽ bị khóa vĩnh viễn khỏi hệ thống.</li>
              </ul>
            </div>

            <div className="space-y-3 pt-2">
              <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={infoAccurate}
                  onChange={(e) => setInfoAccurate(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-[#12372d] focus:ring-[#12372d]"
                />
                <span>Tôi cam kết toàn bộ thông tin đăng ký kinh doanh cung cấp phía trên là hoàn toàn chính xác và trung thực. *</span>
              </label>

              <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={policyAgreed}
                  onChange={(e) => setPolicyAgreed(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-[#12372d] focus:ring-[#12372d]"
                />
                <span>Tôi hoàn toàn đồng ý và tuân thủ chính sách, quy chế nhập hàng sỉ đại lý của Shop Thu Bùi. *</span>
              </label>
            </div>

            <div className="pt-4 border-t border-slate-100 flex justify-between">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="rounded-xl border border-slate-200 bg-white text-slate-600 font-semibold text-xs px-5 py-2.5 hover:bg-slate-50 transition-all"
              >
                Quay lại
              </button>
              <button
                type="submit"
                disabled={upgradeMutation.isPending}
                className="rounded-xl bg-[#12372d] hover:bg-[#1f6a52] text-white font-bold text-xs px-6 py-2.5 shadow-md shadow-[#12372d]/10 transition-all flex items-center gap-1.5 disabled:opacity-50"
              >
                {upgradeMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Nộp hồ sơ duyệt sỉ B2B
              </button>
            </div>
          </div>
      </form>
    </div>
  );
}
