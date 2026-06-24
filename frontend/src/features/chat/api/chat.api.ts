import { api } from "@/lib/axios";

/**
 * Gửi tin nhắn cho Chatbot hỗ trợ Gemini AI
 * @param message Nội dung tin nhắn của khách hàng
 * @returns Phản hồi từ AI
 */
export const sendChatMessage = async (message: string): Promise<string> => {
  try {
    const res = await api.post("/api/chat", { message });
    if (res.data.success) {
      return res.data.data.reply;
    }
    throw new Error(res.data.message || "Không thể kết nối với Chatbot");
  } catch (error: any) {
    console.error("Chat API Error:", error);
    throw new Error(error.response?.data?.message || "Lỗi trò chuyện, vui lòng thử lại!");
  }
};
