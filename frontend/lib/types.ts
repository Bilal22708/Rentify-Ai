export type UserRole = "USER" | "ADMIN";

export type RentalCategory =
  | "ELECTRONICS"
  | "CAMERAS"
  | "TOOLS"
  | "VEHICLES"
  | "FURNITURE"
  | "SPORTS"
  | "CLOTHING"
  | "OTHER";

export type ItemCondition = "NEW" | "LIKE_NEW" | "GOOD" | "FAIR";

export type BookingStatus =
  | "PENDING"
  | "APPROVED"
  | "CONFIRMED"
  | "ACTIVE"
  | "COMPLETED"
  | "REJECTED"
  | "CANCELLED";

export type Tokens = {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
};

export type User = {
  id: string;
  email: string;
  full_name: string;
  is_active: boolean;
  role: UserRole;
  created_at: string;
};

export type AdminStats = {
  users: number;
  admins: number;
  items: number;
  active_items: number;
  bookings: number;
  pending_bookings: number;
};

export type ItemImage = {
  id: string;
  item_id: string;
  url: string;
  public_id: string;
  sort_order: number;
  created_at: string;
};

export type AvailabilityWindow = {
  id: string;
  item_id: string;
  start_date: string;
  end_date: string;
  note: string | null;
  created_at: string;
};

export type Item = {
  id: string;
  owner_id: string;
  name: string;
  category: RentalCategory;
  description: string;
  daily_price: number;
  currency: string;
  location: string;
  condition: ItemCondition;
  is_available: boolean;
  images: ItemImage[];
  availability_windows: AvailabilityWindow[];
  created_at: string;
  updated_at: string;
};

export type Booking = {
  id: string;
  item_id: string;
  item_name: string | null;
  item_image_url: string | null;
  customer_id: string;
  customer_name: string | null;
  customer_email: string | null;
  owner_id: string;
  owner_email: string | null;
  start_date: string;
  end_date: string;
  days: number;
  daily_price_snapshot: number;
  total_price_snapshot: number;
  status: BookingStatus;
  note: string | null;
  created_at: string;
  updated_at: string;
  decided_at: string | null;
  confirmed_at: string | null;
  cancelled_at: string | null;
};

export type AppNotification = {
  id: string;
  type: string;
  title: string;
  body: string;
  payload: Record<string, unknown>;
  is_read: boolean;
  related_booking_id: string | null;
  created_at: string;
};

export type Conversation = {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
};

export type ChatMessage = {
  id: string;
  role: "user" | "assistant" | "system" | "tool";
  content: string;
  intent: string | null;
  created_at: string;
};

export type ChatReply = {
  conversation_id: string;
  reply: string;
  intent: string;
  tools_used: string[];
  data: Record<string, unknown> | null;
};

export type ItemInput = {
  name: string;
  category: RentalCategory;
  description: string;
  daily_price: number;
  location: string;
  condition: ItemCondition;
  is_available: boolean;
};

export type AvailabilityInput = {
  start_date: string;
  end_date: string;
  note?: string | null;
};
