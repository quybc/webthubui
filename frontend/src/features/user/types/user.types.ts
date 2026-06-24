export interface UserProfile {
  id: number;
  full_name: string;
  email: string;
  phone: string | null;
  address: string | null;
  gender: string | null;
  role: string;
  customer_type: string;
  wholesale_approved: boolean;
  account_status: string;
  is_active: boolean;
  created_at: string;
}
