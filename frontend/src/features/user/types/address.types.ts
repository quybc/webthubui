export interface UserAddress {
  id: number;
  user_id: number;
  full_name: string;
  phone: string;
  province: string;
  district: string;
  ward: string;
  detailed_address: string;
  is_default: boolean;
  created_at?: string;
  updated_at?: string;
}
