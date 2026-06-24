"use client";

import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { sendWholesaleOtp, registerWholesaleExtended } from "../api/wholesale.api";
import {
  ShieldCheck,
  Building,
  User,
  FileText,
  Mail,
  Phone,
  Globe,
  Facebook,
  Upload,
  CheckCircle,
  AlertCircle,
  Loader2,
  Calendar,
  DollarSign,
  Briefcase
} from "lucide-react";

const wholesaleSchema = z.object({
  // Step 1
  email: z.string().email("Email không hợp lệ"),
  otp_code: z.string().length(6, "Mã OTP phải gồm 6 ký tự"),
  password: z.string().min(6, "Mật khẩu tối thiểu 6 ký tự"),

  // Step 2 (Rep Info)
  full_name: z.string().min(2, "Họ tên người đại diện tối thiểu 2 ký tự"),
  rep_phone: z.string().regex(/^[0-9+]{9,15}$/, "Số điện thoại không hợp lệ"),
  rep_id_number: z.string().min(9, "Số CMND/CCCD không hợp lệ"),

  // Step 3 (Business Info)
  store_name: z.string().min(2, "Tên cửa hàng/Công ty tối thiểu 2 ký tự"),
  business_type: z.string().min(1, "Vui lòng chọn loại hình kinh doanh"),
  website: z.string().url("Website không đúng định dạng URL").or(z.literal("")),
  facebook_page: z.string().url("Trang Facebook không đúng định dạng URL").or(z.literal("")),

  // Step 4 (Experience)
  years_in_business: z.coerce.number().min(0, "Số năm không hợp lệ"),
  monthly_revenue: z.coerce.number().min(0, "Doanh thu không hợp lệ"),
});

type FormValues = z.infer<typeof wholesaleSchema>;

export default function WholesaleRegisterForm() {
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [otpSent, setOtpSent] = useState(false);
  const [otpTimer, setOtpTimer] = useState(0);
  const [otpVerified, setOtpVerified] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // File Upload State
  const [idCardFront, setIdCardFront] = useState<File | null>(null);
  const [idCardBack, setIdCardBack] = useState<File | null>(null);
  const [businessLicense, setBusinessLicense] = useState<File | null>(null);
  const [storePhotos, setStorePhotos] = useState<File[]>([]);

  // File Preview State
  const [idCardFrontPreview, setIdCardFrontPreview] = useState("");
  const [idCardBackPreview, setIdCardBackPreview] = useState("");
  const [businessLicensePreview, setBusinessLicensePreview] = useState("");
  const [storePhotosPreviews, setStorePhotosPreviews] = useState<string[]>([]);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    trigger,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(wholesaleSchema) as any,
    defaultValues: {
      email: "",
      otp_code: "",
      password: "",
      full_name: "",
      rep_phone: "",
      rep_id_number: "",
      store_name: "",
      business_type: "Cá nhân",
      website: "",
      facebook_page: "",
      years_in_business: 0,
      monthly_revenue: 0,
    },
  });

  const watchEmail = watch("email");

  // Send OTP Mutation
  const sendOtpMutation = useMutation({
    mutationFn: sendWholesaleOtp,
    onSuccess: () => {
      setOtpSent(true);
      setErrorMsg("");
      // Simple 60-second cooldown timer
      setOtpTimer(60);
      const interval = setInterval(() => {
        setOtpTimer((prev) => {
          if (prev <= 1) {
            clearInterval(interval);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    },
    onError: (err: any) => {
      setErrorMsg(err.message || "Không thể gửi OTP. Vui lòng thử lại.");
    },
  });

  // Main Registration Mutation
  const registerMutation = useMutation({
    mutationFn: registerWholesaleExtended,
    onSuccess: () => {
      setStep(5);
      setErrorMsg("");
    },
    onError: (err: any) => {
      setErrorMsg(err.message || "Đăng ký thất bại. Vui lòng thử lại.");
    },
  });

  const handleSendOtp = async () => {
    const isEmailValid = await trigger("email");
    if (!isEmailValid) return;
    sendOtpMutation.mutate(watchEmail);
  };

  const handleNextStep1 = async () => {
    const isStep1Valid = await trigger(["email", "otp_code", "password"]);
    if (isStep1Valid) {
      setStep(2);
      setErrorMsg("");
    }
  };

  const handleNextStep2 = async () => {
    const isStep2Valid = await trigger([
      "full_name",
      "rep_phone",
      "rep_id_number",
      "store_name",
      "business_type",
      "website",
      "facebook_page"
    ]);
    if (isStep2Valid) {
      setStep(3);
      setErrorMsg("");
    }
  };

  const handleNextStep3 = async () => {
    const isStep3Valid = await trigger([
      "years_in_business",
      "monthly_revenue"
    ]);
    if (isStep3Valid) {
      // Basic verification of documents
      if (!idCardFront || !idCardBack) {
        setErrorMsg("Vui lòng tải lên ảnh CCCD mặt trước và mặt sau.");
        return;
      }
      setStep(4);
      setErrorMsg("");
    }
  };

  const onFormSubmit = (data: FormValues) => {
    setErrorMsg("");
    const fd = new FormData();
    // Append form text fields
    Object.keys(data).forEach((key) => {
      fd.append(key, String((data as any)[key]));
    });
    // Add legacy field compatibility for old tests
    fd.append("company_name", data.store_name);

    // Append files
    if (idCardFront) fd.append("id_card_front", idCardFront);
    if (idCardBack) fd.append("id_card_back", idCardBack);
    if (businessLicense) fd.append("business_license", businessLicense);
    
    storePhotos.forEach((file) => {
      fd.append("store_photos", file);
    });

    registerMutation.mutate(fd);
  };

  const handleFileChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    type: "front" | "back" | "license" | "store"
  ) => {
    if (!e.target.files) return;
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    if (type === "front") {
      setIdCardFront(files[0]);
      setIdCardFrontPreview(URL.createObjectURL(files[0]));
    } else if (type === "back") {
      setIdCardBack(files[0]);
      setIdCardBackPreview(URL.createObjectURL(files[0]));
    } else if (type === "license") {
      setBusinessLicense(files[0]);
      setBusinessLicensePreview(URL.createObjectURL(files[0]));
    } else if (type === "store") {
      const nextPhotos = [...storePhotos, ...files].slice(0, 5);
      setStorePhotos(nextPhotos);
      setStorePhotosPreviews(nextPhotos.map((f) => URL.createObjectURL(f)));
    }
  };

  const removeStorePhoto = (index: number) => {
    const nextPhotos = storePhotos.filter((_, idx) => idx !== index);
    setStorePhotos(nextPhotos);
    setStorePhotosPreviews(nextPhotos.map((f) => URL.createObjectURL(f)));
  };

  return (
    <div className="w-full max-w-4xl mx-auto bg-white rounded-3xl border border-slate-100 shadow-xl overflow-hidden transition-all duration-300">
      {/* HEADER SECTION */}
      <div className="bg-gradient-to-r from-[#12372d] to-[#1f6a52] px-8 py-10 text-white text-center">
        <Building className="h-12 w-12 mx-auto mb-3 opacity-90 animate-bounce" />
        <h1 className="text-3xl font-extrabold tracking-tight">Đăng Ký Tài Khoản Khách Sỉ B2B</h1>
        <p className="mt-2 text-sm text-[#eef4f2] max-w-lg mx-auto">
          Tham gia hệ thống bán sỉ của Shop Thu Bùi để nhận chính sách giá ưu đãi dành riêng cho đại lý và nhà thuốc.
        </p>
      </div>

      {/* STEP PROGRESS TRACKER */}
      {step < 5 && (
        <div className="px-8 pt-8 pb-4 border-b border-slate-100">
          <div className="flex items-center justify-between">
            {[
              { idx: 1, label: "Xác thực", icon: ShieldCheck },
              { idx: 2, label: "Thông tin", icon: User },
              { idx: 3, label: "Kinh nghiệm", icon: Briefcase },
              { idx: 4, label: "Tài liệu đính kèm", icon: FileText }
            ].map((s) => {
              const StepIcon = s.icon;
              const isCurrent = step === s.idx;
              const isPassed = step > s.idx;
              return (
                <div key={s.idx} className="flex-1 flex flex-col items-center relative">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-full border-2 font-bold text-sm transition-all duration-300 ${
                      isCurrent
                        ? "border-[#12372d] bg-[#12372d] text-white shadow-md shadow-[#12372d]/20 scale-110"
                        : isPassed
                        ? "border-emerald-600 bg-emerald-50 text-emerald-600"
                        : "border-slate-200 bg-slate-50 text-slate-400"
                    }`}
                  >
                    {isPassed ? "✓" : s.idx}
                  </div>
                  <span
                    className={`mt-2 text-xs font-semibold tracking-wide text-center transition-all ${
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
      )}

      {/* FORM BODY */}
      <form onSubmit={handleSubmit(onFormSubmit as any)} className="p-8">
        {errorMsg && (
          <div className="mb-6 flex items-center gap-3 rounded-2xl border border-rose-100 bg-rose-50 p-4 text-sm font-semibold text-rose-700">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <p>{errorMsg}</p>
          </div>
        )}

        {/* STEP 1: ACCOUNT EMAIL OTP VERIFICATION */}
        {step === 1 && (
          <div className="space-y-5">
            <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[#12372d]" />
              Bước 1: Xác thực tài khoản đại diện
            </h3>
            
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                  Email đăng nhập đại diện
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    {...register("email")}
                    placeholder="ví dụ: daily@gmail.com"
                    className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-4 text-sm font-medium outline-none transition-all focus:border-[#12372d] focus:ring-2 focus:ring-[#e9f4f0]"
                  />
                </div>
                {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                  Mật khẩu tài khoản sỉ
                </label>
                <input
                  type="password"
                  {...register("password")}
                  placeholder="Nhập mật khẩu"
                  className="w-full rounded-xl border border-slate-200 py-3 px-4 text-sm font-medium outline-none transition-all focus:border-[#12372d] focus:ring-2 focus:ring-[#e9f4f0]"
                />
                {errors.password && <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                Mã xác thực email (OTP)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={6}
                  {...register("otp_code")}
                  placeholder="Nhập 6 số xác thực"
                  className="max-w-[200px] text-center tracking-widest font-mono rounded-xl border border-slate-200 py-3 px-4 text-sm outline-none transition-all focus:border-[#12372d] focus:ring-2 focus:ring-[#e9f4f0]"
                />
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={sendOtpMutation.isPending || otpTimer > 0}
                  className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs px-4 py-3 disabled:opacity-50 transition-all flex items-center gap-1.5"
                >
                  {sendOtpMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {otpTimer > 0 ? `Gửi lại sau (${otpTimer}s)` : otpSent ? "Gửi lại mã OTP" : "Gửi mã xác thực"}
                </button>
              </div>
              {errors.otp_code && <p className="mt-1 text-xs text-rose-600">{errors.otp_code.message}</p>}
              {otpSent && !errors.otp_code && (
                <p className="mt-1.5 text-xs text-emerald-600 font-semibold flex items-center gap-1">
                  ✓ Mã OTP đã được gửi về email của bạn, vui lòng kiểm tra hộp thư.
                </p>
              )}
            </div>

            <div className="pt-4 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={handleNextStep1}
                className="rounded-xl bg-[#12372d] hover:bg-[#1f6a52] text-white font-bold text-sm px-6 py-3 shadow-md shadow-[#12372d]/10 transition-all"
              >
                Tiếp tục
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: REPRESENTATIVE & BUSINESS INFO */}
        {step === 2 && (
          <div className="space-y-5">
            <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <User className="h-5 w-5 text-[#12372d]" />
              Bước 2: Thông tin đại diện & Doanh nghiệp
            </h3>

            {/* Rep Info */}
            <div className="bg-slate-50/50 p-5 rounded-2xl border border-slate-100 space-y-4">
              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider border-b border-slate-100 pb-2">
                Thông tin người đại diện
              </h4>
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Họ & tên người đại diện
                  </label>
                  <input
                    type="text"
                    {...register("full_name")}
                    placeholder="ví dụ: Nguyễn Văn A"
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 px-3 text-sm outline-none transition-all focus:border-[#12372d]"
                  />
                  {errors.full_name && <p className="mt-1 text-xs text-rose-600">{errors.full_name.message}</p>}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Số điện thoại liên hệ
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-3 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      {...register("rep_phone")}
                      placeholder="ví dụ: 0987654321"
                      className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none transition-all focus:border-[#12372d]"
                    />
                  </div>
                  {errors.rep_phone && <p className="mt-1 text-xs text-rose-600">{errors.rep_phone.message}</p>}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Số CMND/CCCD
                  </label>
                  <input
                    type="text"
                    {...register("rep_id_number")}
                    placeholder="Nhập số CCCD"
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 px-3 text-sm outline-none transition-all focus:border-[#12372d]"
                  />
                  {errors.rep_id_number && <p className="mt-1 text-xs text-rose-600">{errors.rep_id_number.message}</p>}
                </div>
              </div>
            </div>

            {/* Business Info */}
            <div className="bg-slate-50/50 p-5 rounded-2xl border border-slate-100 space-y-4">
              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider border-b border-slate-100 pb-2">
                Thông tin doanh nghiệp / Cửa hàng
              </h4>
              
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Tên Quầy thuốc / Nhà thuốc / Công ty
                  </label>
                  <input
                    type="text"
                    {...register("store_name")}
                    placeholder="ví dụ: Nhà thuốc Thu Bùi chi nhánh 1"
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 px-3 text-sm outline-none transition-all focus:border-[#12372d]"
                  />
                  {errors.store_name && <p className="mt-1 text-xs text-rose-600">{errors.store_name.message}</p>}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Loại hình kinh doanh
                  </label>
                  <select
                    {...register("business_type")}
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 px-3 text-sm outline-none transition-all focus:border-[#12372d]"
                  >
                    <option value="Cá nhân">Cá nhân (Quầy thuốc nhỏ)</option>
                    <option value="Hộ kinh doanh">Hộ kinh doanh gia đình</option>
                    <option value="Doanh nghiệp">Doanh nghiệp tư nhân</option>
                    <option value="Đại lý">Đại lý phân phối mỹ phẩm/dược phẩm</option>
                  </select>
                  {errors.business_type && <p className="mt-1 text-xs text-rose-600">{errors.business_type.message}</p>}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1 flex items-center gap-1">
                    <Globe className="h-3.5 w-3.5 text-slate-400" />
                    Website (nếu có)
                  </label>
                  <input
                    type="text"
                    {...register("website")}
                    placeholder="https://..."
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 px-3 text-sm outline-none transition-all focus:border-[#12372d]"
                  />
                  {errors.website && <p className="mt-1 text-xs text-rose-600">{errors.website.message}</p>}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1 flex items-center gap-1">
                    <Facebook className="h-3.5 w-3.5 text-slate-400" />
                    Facebook Page
                  </label>
                  <input
                    type="text"
                    {...register("facebook_page")}
                    placeholder="https://facebook.com/..."
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 px-3 text-sm outline-none transition-all focus:border-[#12372d]"
                  />
                  {errors.facebook_page && <p className="mt-1 text-xs text-rose-600">{errors.facebook_page.message}</p>}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex justify-between">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="rounded-xl border border-slate-200 bg-white text-slate-600 font-semibold text-sm px-6 py-3 hover:bg-slate-50 transition-all"
              >
                Quay lại
              </button>
              <button
                type="button"
                onClick={handleNextStep2}
                className="rounded-xl bg-[#12372d] hover:bg-[#1f6a52] text-white font-bold text-sm px-6 py-3 shadow-md shadow-[#12372d]/10 transition-all"
              >
                Tiếp tục
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: BUSINESS EXPERIENCE */}
        {step === 3 && (
          <div className="space-y-5">
            <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <Briefcase className="h-5 w-5 text-[#12372d]" />
              Bước 3: Kinh nghiệm hoạt động
            </h3>

            {/* Experience */}
            <div className="bg-slate-50/50 p-5 rounded-2xl border border-slate-100 space-y-4">
              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider border-b border-slate-100 pb-2">
                Kinh nghiệm hoạt động
              </h4>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1 flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" />
                    Số năm hoạt động kinh doanh
                  </label>
                  <input
                    type="number"
                    {...register("years_in_business")}
                    placeholder="ví dụ: 3"
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 px-3 text-sm outline-none transition-all focus:border-[#12372d]"
                  />
                  {errors.years_in_business && <p className="mt-1 text-xs text-rose-600">{errors.years_in_business.message}</p>}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1 flex items-center gap-1">
                    <DollarSign className="h-3.5 w-3.5 text-slate-400" />
                    Doanh thu trung bình tháng (VND)
                  </label>
                  <input
                    type="number"
                    {...register("monthly_revenue")}
                    placeholder="ví dụ: 100000000"
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 px-3 text-sm outline-none transition-all focus:border-[#12372d]"
                  />
                  {errors.monthly_revenue && <p className="mt-1 text-xs text-rose-600">{errors.monthly_revenue.message}</p>}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex justify-between">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="rounded-xl border border-slate-200 bg-white text-slate-600 font-semibold text-sm px-6 py-3 hover:bg-slate-50 transition-all"
              >
                Quay lại
              </button>
              <button
                type="button"
                onClick={handleNextStep3}
                className="rounded-xl bg-[#12372d] hover:bg-[#1f6a52] text-white font-bold text-sm px-6 py-3 shadow-md shadow-[#12372d]/10 transition-all"
              >
                Tiếp tục
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: VERIFICATION DOCUMENTS UPLOAD */}
        {step === 4 && (
          <div className="space-y-5">
            <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <FileText className="h-5 w-5 text-[#12372d]" />
              Bước 4: Tài liệu đính kèm kiểm duyệt
            </h3>

            <div className="grid gap-6 sm:grid-cols-2">
              {/* ID Front */}
              <div className="border border-slate-100 bg-slate-50/50 p-4 rounded-2xl flex flex-col items-center text-center">
                <span className="text-xs font-bold text-slate-600 mb-2">Ảnh CCCD Mặt Trước *</span>
                {idCardFrontPreview ? (
                  <img src={idCardFrontPreview} alt="CCCD Truoc" className="h-32 object-cover rounded-lg mb-3 border" />
                ) : (
                  <div className="h-32 w-full max-w-[200px] border-2 border-dashed border-slate-200 rounded-lg flex items-center justify-center text-slate-300 mb-3 bg-white">
                    <Upload className="h-8 w-8" />
                  </div>
                )}
                <label className="cursor-pointer bg-white border border-slate-200 px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 hover:bg-slate-50 transition-all">
                  Chọn ảnh tải lên
                  <input type="file" accept="image/*" onChange={(e) => handleFileChange(e, "front")} className="hidden" />
                </label>
              </div>

              {/* ID Back */}
              <div className="border border-slate-100 bg-slate-50/50 p-4 rounded-2xl flex flex-col items-center text-center">
                <span className="text-xs font-bold text-slate-600 mb-2">Ảnh CCCD Mặt Sau *</span>
                {idCardBackPreview ? (
                  <img src={idCardBackPreview} alt="CCCD Sau" className="h-32 object-cover rounded-lg mb-3 border" />
                ) : (
                  <div className="h-32 w-full max-w-[200px] border-2 border-dashed border-slate-200 rounded-lg flex items-center justify-center text-slate-300 mb-3 bg-white">
                    <Upload className="h-8 w-8" />
                  </div>
                )}
                <label className="cursor-pointer bg-white border border-slate-200 px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 hover:bg-slate-50 transition-all">
                  Chọn ảnh tải lên
                  <input type="file" accept="image/*" onChange={(e) => handleFileChange(e, "back")} className="hidden" />
                </label>
              </div>

              {/* Business License */}
              <div className="border border-slate-100 bg-slate-50/50 p-4 rounded-2xl flex flex-col items-center text-center">
                <span className="text-xs font-bold text-slate-600 mb-2">Giấy Phép Kinh Doanh / Giấy phép ngành Y (nếu có)</span>
                {businessLicensePreview ? (
                  <img src={businessLicensePreview} alt="GPKD" className="h-32 object-cover rounded-lg mb-3 border" />
                ) : (
                  <div className="h-32 w-full max-w-[200px] border-2 border-dashed border-slate-200 rounded-lg flex items-center justify-center text-slate-300 mb-3 bg-white">
                    <Upload className="h-8 w-8" />
                  </div>
                )}
                <label className="cursor-pointer bg-white border border-slate-200 px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 hover:bg-slate-50 transition-all">
                  Chọn ảnh tải lên
                  <input type="file" accept="image/*" onChange={(e) => handleFileChange(e, "license")} className="hidden" />
                </label>
              </div>

              {/* Store Photos */}
              <div className="border border-slate-100 bg-slate-50/50 p-4 rounded-2xl flex flex-col items-center text-center">
                <span className="text-xs font-bold text-slate-600 mb-2">Ảnh Cửa Hàng / Biển Hiệu (Tối đa 5 ảnh)</span>
                <div className="flex gap-2 overflow-x-auto w-full max-w-[250px] mb-3 pb-1 h-32 items-center justify-start border border-dashed border-slate-200 bg-white rounded-lg p-2">
                  {storePhotosPreviews.length === 0 ? (
                    <span className="text-xs text-slate-300 w-full text-center">Chưa chọn ảnh nào</span>
                  ) : (
                    storePhotosPreviews.map((src, idx) => (
                      <div key={idx} className="relative shrink-0">
                        <img src={src} alt="Store" className="h-24 w-20 object-cover rounded border" />
                        <button
                          type="button"
                          onClick={() => removeStorePhoto(idx)}
                          className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full text-[9px] w-4 h-4 flex items-center justify-center"
                        >
                          ×
                        </button>
                      </div>
                    ))
                  )}
                </div>
                <label className="cursor-pointer bg-white border border-slate-200 px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 hover:bg-slate-50 transition-all">
                  Chọn các ảnh tải lên
                  <input type="file" multiple accept="image/*" onChange={(e) => handleFileChange(e, "store")} className="hidden" />
                </label>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex justify-between">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="rounded-xl border border-slate-200 bg-white text-slate-600 font-semibold text-sm px-6 py-3 hover:bg-slate-50 transition-all"
              >
                Quay lại
              </button>
              <button
                type="submit"
                disabled={registerMutation.isPending}
                className="rounded-xl bg-[#12372d] hover:bg-[#1f6a52] text-white font-bold text-sm px-8 py-3 shadow-md shadow-[#12372d]/10 transition-all flex items-center gap-1.5 disabled:opacity-50"
              >
                {registerMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Nộp hồ sơ đăng ký
              </button>
            </div>
          </div>
        )}

        {/* STEP 5: REGISTRATION COMPLETED SUCCESS PAGE */}
        {step === 5 && (
          <div className="text-center py-10 space-y-4">
            <CheckCircle className="h-16 w-16 text-emerald-500 mx-auto animate-bounce" />
            <h2 className="text-2xl font-bold text-slate-900">Nộp Hồ Sơ Đăng Ký Thành Công!</h2>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              Hệ thống đã nhận được hồ sơ đăng ký bán sỉ B2B của bạn. Ban quản trị sẽ tiến hành thẩm định thông tin và phê duyệt trong vòng 24 giờ làm việc. Email thông báo sẽ được gửi trực tiếp về địa chỉ của bạn.
            </p>
            <div className="pt-6">
              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  setOtpSent(false);
                  setOtpVerified(false);
                  setIdCardFront(null);
                  setIdCardBack(null);
                  setBusinessLicense(null);
                  setStorePhotos([]);
                  setIdCardFrontPreview("");
                  setIdCardBackPreview("");
                  setBusinessLicensePreview("");
                  setStorePhotosPreviews([]);
                  setValue("email", "");
                  setValue("otp_code", "");
                  setValue("password", "");
                }}
                className="rounded-xl bg-[#12372d] hover:bg-[#1f6a52] text-white font-bold text-sm px-6 py-3 transition-all"
              >
                Đăng ký tài khoản khác
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
