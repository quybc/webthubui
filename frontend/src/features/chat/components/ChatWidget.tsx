"use client";

import { useEffect, useState, useRef } from "react";
import {
  ArrowLeft,
  Bot,
  ChevronRight,
  Headphones,
  Loader2,
  MessageCircle,
  Send,
  ShieldCheck,
  X,
} from "lucide-react";
import { sendChatMessage } from "../api/chat.api";
import { getPublicFaqs, type FAQItem } from "../api/faq.api";

const ZALO_URL = "https://zalo.me/3940307219464861732";
const FACEBOOK_URL = "https://www.facebook.com/shopthubui123?locale=vi_VN";

type Message = {
  id: string;
  role: "user" | "bot";
  text: string;
  time: string;
};

const URL_REGEX = /(https?:\/\/[^\s<>]+)/g;

const renderMessageText = (text: string, isUser: boolean) =>
  text.split(URL_REGEX).map((part, idx) => {
    if (!/^https?:\/\//i.test(part)) return part;
    const match = part.match(/^(.*?)([.,;:!?)]*)$/);
    const url = match ? match[1] : part;
    const trailing = match ? match[2] : "";
    const isZalo = /zalo\.me/i.test(url);
    const isFacebook = /facebook\.com|fb\.com/i.test(url);
    const label = isZalo ? "Chat Zalo ngay ↗" : isFacebook ? "Nhắn Facebook ↗" : url;
    return (
      <span key={idx}>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className={
            isUser
              ? "underline font-semibold text-white"
              : isZalo
                ? "inline-flex items-center rounded-md bg-blue-50 px-1.5 py-0.5 font-semibold text-blue-600 underline decoration-blue-300 hover:bg-blue-100"
                : isFacebook
                  ? "inline-flex items-center rounded-md bg-sky-50 px-1.5 py-0.5 font-semibold text-[#1877F2] underline decoration-sky-300 hover:bg-sky-100"
                  : "font-semibold text-primary underline break-all hover:opacity-80"
          }
        >
          {label}
        </a>
        {trailing}
      </span>
    );
  });

export default function ChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [view, setView] = useState<"menu" | "chat">("menu");
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "bot",
      text: "Dạ, em chào Anh/Chị! Em là trợ lý ảo từ SHOP THU BÙI. Em có thể hỗ trợ giải đáp nhanh các thắc mắc về sản phẩm và mua sắm của mình được không ạ? 🥰",
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    },
  ]);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [faqs, setFaqs] = useState<FAQItem[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [mobileBoxStyle, setMobileBoxStyle] = useState<{ top: number; height: number } | null>(null);

  useEffect(() => {
    if (!isOpen || view !== "chat" || typeof window === "undefined") {
      setMobileBoxStyle(null);
      return;
    }

    const syncViewport = () => {
      if (window.innerWidth >= 1024) {
        setMobileBoxStyle(null);
        return;
      }
      const vv = window.visualViewport;
      const vh = vv ? vv.height : window.innerHeight;
      const offsetTop = vv ? vv.offsetTop : 0;
      const keyboardOpen = vv ? vh < window.innerHeight - 100 : false;
      const boxHeight = Math.max(260, Math.min(460, Math.floor(vh - (keyboardOpen ? 20 : 120))));
      const top = keyboardOpen
        ? Math.round(offsetTop + 10)
        : Math.round(offsetTop + Math.max(12, vh - boxHeight - 92));
      setMobileBoxStyle({ top, height: boxHeight });
    };

    syncViewport();
    const vv = window.visualViewport;
    vv?.addEventListener("resize", syncViewport);
    vv?.addEventListener("scroll", syncViewport);
    window.addEventListener("resize", syncViewport);
    return () => {
      vv?.removeEventListener("resize", syncViewport);
      vv?.removeEventListener("scroll", syncViewport);
      window.removeEventListener("resize", syncViewport);
    };
  }, [isOpen, view]);

  // Load FAQ Suggestions
  useEffect(() => {
    const loadFaqs = async () => {
      const data = await getPublicFaqs();
      setFaqs(data);
    };
    loadFaqs();
  }, []);

  // Auto scroll to bottom of chat
  useEffect(() => {
    if (view === "chat") {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen, view]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  const toggleOpen = () => {
    if (isOpen) {
      setIsOpen(false);
    } else {
      setView("menu");
      setIsOpen(true);
    }
  };

  const handleSendMessage = async () => {
    const trimmed = inputValue.trim();
    if (!trimmed || isLoading) return;

    const timestamp = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const userMsg: Message = { id: Date.now().toString(), role: "user", text: trimmed, time: timestamp };

    setMessages((prev) => [...prev, userMsg]);
    setInputValue("");
    setIsLoading(true);

    try {
      const reply = await sendChatMessage(trimmed);
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: "bot",
          text: reply,
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
    } catch (error: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: "bot",
          text: "Dạ, em gặp trục trặc kết nối một xíu. Anh/Chị nhắn lại giúp em nhé ạ!",
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectFAQ = async (faq: FAQItem) => {
    if (isLoading) return;

    const timestamp = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const userMsg: Message = { id: Date.now().toString(), role: "user", text: faq.question, time: timestamp };

    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);

    // Giả lập độ trễ ngắn cho mượt mà
    await new Promise((resolve) => setTimeout(resolve, 600));

    setMessages((prev) => [
      ...prev,
      {
        id: (Date.now() + 1).toString(),
        role: "bot",
        text: faq.answer,
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      },
    ]);
    setIsLoading(false);
  };

  return (
    <>
      {/* Nút Bong Bóng Chat nổi */}
      <button
        type="button"
        suppressHydrationWarning
        onClick={toggleOpen}
        className="fixed right-4 bottom-20 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-white shadow-lg transition-transform hover:scale-105 active:scale-95 lg:right-6 lg:bottom-6 lg:z-50 lg:h-14 lg:w-14"
        aria-label={isOpen ? "Đóng hỗ trợ" : "Mở hỗ trợ"}
        aria-expanded={isOpen}
      >
        {isOpen ? <X size={24} /> : <MessageCircle size={24} />}
        {!isOpen && (
          <span className="absolute top-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-400" />
        )}
      </button>

      {/* Khung cửa sổ Hỗ trợ / Chat */}
      {isOpen && view === "menu" && (
        <div
          role="dialog"
          aria-label="Hỗ trợ SHOP THU BÙI"
          className="fixed right-4 bottom-36 z-50 w-[calc(100vw-2rem)] max-w-[360px] overflow-hidden rounded-3xl border border-border bg-white shadow-2xl lg:right-6 lg:bottom-24 lg:w-[360px]"
        >
          {/* Header */}
          <div className="relative overflow-hidden bg-gradient-to-br from-[#0f3d2e] via-primary to-[#2e8a6b] px-5 py-4 text-white">
            <div
              className="pointer-events-none absolute inset-0 opacity-10"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(135deg, #fff 0, #fff 1px, transparent 1px, transparent 14px)",
              }}
            />
            <div className="relative flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/15">
                  <Headphones size={22} />
                  <span className="absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-[#0f3d2e] bg-emerald-400" />
                </div>
                <div>
                  <h4 className="text-base font-bold leading-tight">Hỗ trợ SHOP THU BÙI</h4>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-white/90">
                    <span className="inline-block h-2 w-2 rounded-full bg-emerald-400" />
                    Đang trực tuyến
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Đóng cửa sổ hỗ trợ"
                className="rounded-full p-1.5 text-white/80 transition hover:bg-white/15 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Danh sách kênh hỗ trợ */}
          <div className="space-y-3 p-4">
            {/* 1. Chat Zalo */}
            <a
              href={ZALO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 rounded-2xl border border-border bg-white p-3 transition hover:border-blue-200 hover:bg-blue-50/40"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0084ff] to-[#0068ff] text-white shadow-sm">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M12 3C6.48 3 2 6.82 2 11.53c0 2.66 1.43 5.04 3.68 6.6L4.8 21l3.64-1.82c1.13.3 2.33.47 3.56.47 5.52 0 10-3.82 10-8.12S17.52 3 12 3Z"
                    fill="currentColor"
                  />
                  <path
                    d="M9.1 8.9h5.6L9.2 14.3h5.7"
                    stroke="#0068ff"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-sm font-bold text-foreground">Chat Zalo với shop</span>
                  <span className="shrink-0 rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                    NHANH NHẤT
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-neutral-500">
                  Nhắn trực tiếp cho đội ngũ, trả lời nhanh
                </p>
              </div>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-500">
                <ChevronRight size={16} />
              </span>
            </a>

            {/* 2. Chat với trợ lý ảo */}
            <button
              type="button"
              onClick={() => setView("chat")}
              className="flex w-full items-center gap-3 rounded-2xl border border-primary/25 bg-accent/60 p-3 text-left transition hover:border-primary/40 hover:bg-accent"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-[#2e8a6b] text-white shadow-sm">
                <Bot size={24} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-sm font-bold text-foreground">Chat với trợ lý ảo</span>
                  <span className="shrink-0 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-bold text-primary">
                    24/7
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-neutral-500">
                  Giải đáp tự động về sản phẩm, giá và đơn hàng
                </p>
              </div>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-white">
                <ChevronRight size={16} />
              </span>
            </button>

            {/* 3. Liên hệ Facebook */}
            <a
              href={FACEBOOK_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 rounded-2xl border border-border bg-white p-3 transition hover:border-indigo-200 hover:bg-indigo-50/40"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#1877f2] to-[#0c56c2] text-white shadow-sm">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5Z" />
                </svg>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-sm font-bold text-foreground">Liên hệ qua Facebook</span>
                </div>
                <p className="mt-0.5 text-xs text-neutral-500">
                  Fanpage chính thức, cập nhật ưu đãi mới
                </p>
              </div>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-500">
                <ChevronRight size={16} />
              </span>
            </a>

            {/* Ghi chú bảo mật */}
            <div className="flex items-center gap-2.5 rounded-2xl bg-accent px-3.5 py-2.5 text-xs text-neutral-600">
              <ShieldCheck size={18} className="shrink-0 text-primary" />
              <p>
                Hỗ trợ <strong className="font-semibold text-foreground">không bao giờ</strong> hỏi
                mật khẩu hay mã OTP của bạn.
              </p>
            </div>
          </div>
        </div>
      )}

      {isOpen && view === "chat" && (
        <div
          role="dialog"
          aria-label="Trợ lý ảo Shop Thu Bùi"
          style={mobileBoxStyle ? { top: `${mobileBoxStyle.top}px`, height: `${mobileBoxStyle.height}px` } : undefined}
          className="fixed inset-x-3 z-50 mx-auto flex h-[450px] max-h-[calc(100dvh-7rem)] w-auto max-w-[380px] flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-2xl lg:inset-x-auto lg:top-auto lg:right-6 lg:bottom-24 lg:h-[500px] lg:w-[380px]"
        >
          {/* Header */}
          <div className="flex items-center justify-between bg-primary p-4 text-white">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setView("menu")}
                aria-label="Quay lại kênh hỗ trợ"
                className="rounded-full p-1 text-white/90 hover:bg-white/15"
              >
                <ArrowLeft size={18} />
              </button>
              <div className="relative flex h-8 w-8 items-center justify-center rounded-full bg-white/20 p-1 text-sm font-bold">
                AI
                <span className="absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full border-2 border-primary bg-green-500" />
              </div>
              <div>
                <h4 className="text-sm font-semibold">Trợ lý ảo Shop Thu Bùi</h4>
                <p className="text-xs text-white/80">Trực tuyến</p>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              aria-label="Đóng cửa sổ chat"
              className="rounded-full p-1 text-white/80 hover:bg-white/10"
              type="button"
            >
              <X size={18} />
            </button>
          </div>

          {/* Lịch sử tin nhắn */}
          <div className="flex-1 space-y-3 overflow-y-auto bg-neutral-50/50 p-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm shadow-sm ${
                    msg.role === "user"
                      ? "rounded-br-none bg-primary text-white"
                      : "rounded-bl-none bg-white border border-neutral-100 text-foreground"
                  }`}
                >
                  <p className="whitespace-pre-wrap break-words">{renderMessageText(msg.text, msg.role === "user")}</p>
                </div>
                <span className="mt-1 text-[10px] text-neutral-400">{msg.time}</span>
              </div>
            ))}
            {isLoading && (
              <div className="flex items-center gap-2 text-neutral-400">
                <div className="rounded-2xl rounded-bl-none bg-white border border-neutral-100 px-4 py-2 text-sm shadow-sm flex items-center gap-1">
                  <Loader2 size={16} className="animate-spin text-primary" />
                  <span>AI đang soạn trả lời...</span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Câu hỏi gợi ý FAQ */}
          {faqs.length > 0 && (
            <div className="flex gap-2 overflow-x-auto border-t border-border bg-white p-2 scrollbar-none">
              {faqs.map((faq) => (
                <button
                  key={faq.id}
                  type="button"
                  onClick={() => handleSelectFAQ(faq)}
                  disabled={isLoading}
                  className="whitespace-nowrap rounded-full bg-neutral-100 px-3 py-1 text-xs text-neutral-600 transition hover:bg-neutral-200 active:scale-95 disabled:opacity-50"
                >
                  {faq.question}
                </button>
              ))}
            </div>
          )}

          {/* Input Gõ tin nhắn */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="shrink-0 border-t border-border bg-white p-2.5 sm:p-3"
          >
            <div className="flex items-center gap-2 rounded-full border border-border bg-neutral-50 px-3 py-1.5 focus-within:border-primary focus-within:ring-1 focus-within:ring-primary/10">
              <input
                type="text"
                enterKeyHint="send"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="Nhập câu hỏi của bạn..."
                disabled={isLoading}
                className="min-w-0 flex-1 bg-transparent text-[16px] lg:text-sm text-foreground outline-none placeholder:text-neutral-400 disabled:opacity-75"
              />
              <button
                type="submit"
                disabled={isLoading || !inputValue.trim()}
                aria-label="Gửi tin nhắn"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-white transition hover:opacity-90 disabled:bg-neutral-200 disabled:text-neutral-400"
              >
                <Send size={15} />
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
