export type Language = "en" | "ta";

export type Role = "customer" | "owner" | "staff";

export type ShopType = "tailor" | "repair" | "grocery" | "other";

export type OrderStatus =
  | "PLACED"
  | "STARTED"
  | "ONGOING"
  | "FINISHED_BY_STAFF"
  | "OWNER_UPDATED"
  | "PAYMENT_APPROVED"
  | "DONE";

export type TabId =
  | "story"
  | "join"
  | "desk"
  | "database"
  | "settings";

export interface Shop {
  id: string;
  name: string;
  type: ShopType;
  keyword?: string;
}

export interface User {
  id: string;
  name: string;
  phone: string;
  role: Role;
  language: Language;
  shop_id: string;
}

export interface KeywordItem {
  name: string;
  qty: number | null;
  unit: string | null;
}

export interface KeywordCaptureResult {
  addressed_person: string | null;
  items: KeywordItem[];
  fulfilment: "delivery" | "pickup" | null;
  location: string | null;
  time: string | null; // 24h HH:MM
  notes: string | null;
  missing: string[];
  confidence: number; // 0-1
}

export interface StaffActivityEntry {
  id: string;
  actor_name: string;
  actor_role: Role;
  from_status: OrderStatus | null;
  to_status: OrderStatus;
  note?: string;
  timestamp: string;
}

export interface Order {
  id: string;
  receipt_number: string;
  shop_id: string;
  customer_id: string;
  customer_name: string;
  addressed_person?: string | null;
  spoken_language: Language;
  text_en: string;
  text_ta: string;
  item_summary: string;
  items?: KeywordItem[];
  fulfilment?: "delivery" | "pickup" | null;
  location?: string | null;
  due_label: string;
  status: OrderStatus;
  minutes: number | null; // Optional owner-set estimated time limit in minutes
  amount: number | null; // Owner-set final amount in INR
  owner_notes?: string | null;
  due_at: string | null;
  created_at: string;
  started_at?: string | null;
  ongoing_at?: string | null;
  staff_finished_at?: string | null;
  owner_updated_at?: string | null;
  payment_approved_at?: string | null;
  completed_at?: string | null;
  activity_log: StaffActivityEntry[];
}

export interface LedgerEntry {
  order_id: string;
  receipt_number: string;
  shop_id: string;
  item_summary: string;
  customer_name: string;
  minutes_promised: number;
  minutes_taken: number;
  amount: number | null;
  on_time: boolean;
  logged_at: string;
}

export interface DeskNotification {
  id: string;
  shop_id: string;
  order_id: string;
  receipt_number: string;
  target_role: Role;
  target_user_id?: string;
  event:
    | "placed"
    | "started"
    | "ongoing"
    | "finished_by_staff"
    | "payment_requested"
    | "done";
  minutes?: number | null;
  amount?: number | null;
  order_text_en: string;
  order_text_ta: string;
  created_at: string;
  heard: boolean;
}

export interface UserPreferences {
  defaultSpeakLanguage: Language;
  speechRate: "normal" | "slow";
  autoAnnounceInDesk: boolean;
  nimModel: string;
  sarvamSpeaker: string;
}
