import { api } from "@/lib/axios";

export type FAQItem = {
  id: number;
  question: string;
  answer: string;
  is_active: boolean;
};

/**
 * Lấy danh sách câu hỏi gợi ý cho Chatbot (Public)
 */
export const getPublicFaqs = async (): Promise<FAQItem[]> => {
  try {
    const res = await api.get("/api/faqs");
    if (res.data.success) {
      return res.data.data;
    }
    return [];
  } catch (error) {
    console.error("Fetch FAQs Error:", error);
    return [];
  }
};
