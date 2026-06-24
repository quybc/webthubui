"use client";

import { useEffect, useState, useRef } from "react";
import { MessageCircle, X, Send, Loader2 } from "lucide-react";
import { sendChatMessage } from "../api/chat.api";
import { getPublicFaqs, type FAQItem } from "../api/faq.api";

type Message = {
  id: string;
  role: "user" | "bot";
  text: string;
  time: string;
};

export default function ChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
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
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isOpen]);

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
        onClick={() => setIsOpen(!isOpen)}
        className="fixed right-6 bottom-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-white shadow-lg transition-transform hover:scale-105 active:scale-95"
        aria-label="Mở cửa sổ chat"
      >
        {isOpen ? <X size={24} /> : <MessageCircle size={24} />}
      </button>

      {/* Khung cửa sổ Chat */}
      {isOpen && (
        <div className="fixed right-6 bottom-24 z-50 flex h-[500px] w-[360px] flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-2xl backdrop-blur-sm sm:w-[380px]">
          {/* Header */}
          <div className="flex items-center justify-between bg-primary p-4 text-white">
            <div className="flex items-center gap-2">
              <div className="relative h-8 w-8 rounded-full bg-white/20 p-1 flex items-center justify-center font-bold text-sm">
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
                  <p className="whitespace-pre-wrap break-words">{msg.text}</p>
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
          <div className="border-t border-border bg-white p-3">
            <div className="flex items-center gap-2 rounded-full border border-border bg-neutral-50 px-3 py-1.5 focus-within:border-primary focus-within:ring-1 focus-within:ring-primary/10">
              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSendMessage()}
                placeholder="Nhập câu hỏi của bạn..."
                disabled={isLoading}
                className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-neutral-400 disabled:opacity-75"
              />
              <button
                type="button"
                onClick={handleSendMessage}
                disabled={isLoading || !inputValue.trim()}
                className="flex items-center justify-center rounded-full p-1.5 text-primary transition hover:bg-neutral-100 disabled:opacity-50"
              >
                <Send size={18} />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
