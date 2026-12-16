import type {
  AppNotification,
  AvailabilityInput,
  AvailabilityWindow,
  Booking,
  BookingStatus,
  ChatMessage,
  ChatReply,
  Conversation,
  Item,
  ItemImage,
  ItemInput,
  AdminStats,
  Tokens,
  User,
  UserRole,
} from "./types";

const BASE = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000").replace(/\/$/, "");
const API = `${BASE}/api/v1`;
const TOKEN_KEY = "rentify.tokens";

export type PageMeta = { page: number; page_size: number; total: number };

export type ApiResult<T> = {
  data: T;
  meta: PageMeta | null;
  message: string | null;
};

export class ApiError extends Error {
  code: string;
  status: number;
  details: unknown;

  constructor(message: string, code = "error", status = 0, details: unknown = null) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export function getTokens(): Tokens | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(TOKEN_KEY);
    return raw ? (JSON.parse(raw) as Tokens) : null;
  } catch {
    return null;
  }
}

export function setTokens(tokens: Tokens | null) {
  if (typeof window === "undefined") return;
  if (tokens) window.localStorage.setItem(TOKEN_KEY, JSON.stringify(tokens));
  else window.localStorage.removeItem(TOKEN_KEY);
}

async function refreshSession(refreshToken: string): Promise<Tokens | null> {
  try {
    const res = await fetch(`${API}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    if (!res.ok) {
      setTokens(null);
      return null;
    }
    const json = (await res.json()) as { data: Tokens };
    setTokens(json.data);
    return json.data;
  } catch {
    return null;
  }
}

async function request<T>(path: string, init: RequestInit = {}, retry = true): Promise<ApiResult<T>> {
  const headers = new Headers(init.headers);
  const isForm = init.body instanceof FormData;
  if (init.body && !isForm) headers.set("Content-Type", "application/json");

  const tokens = getTokens();
  if (tokens?.access_token) headers.set("Authorization", `Bearer ${tokens.access_token}`);

  let res: Response;
  try {
    res = await fetch(`${API}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(
      `Could not reach the Rentify API at ${BASE}. Is the backend running?`,
      "network_error",
      0,
    );
  }

  if (res.status === 401 && retry && tokens?.refresh_token) {
    const renewed = await refreshSession(tokens.refresh_token);
    if (renewed) return request<T>(path, init, false);
  }

  const json = await res.json().catch(() => null);

  if (!res.ok) {
    const error = json?.error as { code?: string; message?: string; details?: unknown } | undefined;
    if (res.status === 401) setTokens(null);
    throw new ApiError(
      error?.message ?? `Request failed with status ${res.status}.`,
      error?.code ?? "http_error",
      res.status,
      error?.details ?? null,
    );
  }

  return {
    data: (json?.data ?? null) as T,
    meta: (json?.meta ?? null) as PageMeta | null,
    message: (json?.message ?? null) as string | null,
  };
}

function query(params: Record<string, string | number | boolean | null | undefined>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined || value === "") continue;
    search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

export type ItemSearch = {
  q?: string;
  category?: string;
  location?: string;
  min_price?: number | string;
  max_price?: number | string;
  sort_by?: string;
  mine?: boolean;
  include_unavailable?: boolean;
  page?: number;
  page_size?: number;
};

export const api = {
  login: (email: string, password: string) =>
    request<Tokens>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  register: (email: string, password: string, full_name: string) =>
    request<Tokens>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password, full_name }),
    }),

  logout: (refresh_token: string) =>
    request<{ logged_out: boolean }>("/auth/logout", {
      method: "POST",
      body: JSON.stringify({ refresh_token }),
    }),

  me: () => request<User>("/auth/me"),

  updateMe: (full_name: string) =>
    request<User>("/users/me", { method: "PATCH", body: JSON.stringify({ full_name }) }),

  listItems: (params: ItemSearch = {}) =>
    request<Item[]>(`/items${query(params)}`),

  getItem: (itemId: string) => request<Item>(`/items/${itemId}`),

  createItem: (payload: ItemInput & { availability?: AvailabilityInput[] }) =>
    request<Item>("/items", { method: "POST", body: JSON.stringify(payload) }),

  updateItem: (itemId: string, payload: Partial<ItemInput>) =>
    request<Item>(`/items/${itemId}`, { method: "PATCH", body: JSON.stringify(payload) }),

  deleteItem: (itemId: string) =>
    request<{ deleted: boolean }>(`/items/${itemId}`, { method: "DELETE" }),

  addAvailability: (itemId: string, window: AvailabilityInput) =>
    request<AvailabilityWindow[]>(`/items/${itemId}/availability`, {
      method: "POST",
      body: JSON.stringify(window),
    }),

  replaceAvailability: (itemId: string, windows: AvailabilityInput[]) =>
    request<AvailabilityWindow[]>(`/items/${itemId}/availability`, {
      method: "PUT",
      body: JSON.stringify(windows),
    }),

  removeAvailability: (itemId: string, windowId: string) =>
    request<AvailabilityWindow[]>(`/items/${itemId}/availability/${windowId}`, {
      method: "DELETE",
    }),

  uploadImages: (itemId: string, files: File[]) => {
    const form = new FormData();
    files.forEach((file) => form.append("files", file));
    return request<ItemImage[]>(`/images/items/${itemId}`, { method: "POST", body: form });
  },

  deleteImage: (imageId: string) =>
    request<{ deleted: boolean }>(`/images/${imageId}`, { method: "DELETE" }),

  createBooking: (payload: {
    item_id: string;
    start_date: string;
    end_date: string;
    note?: string;
  }) => request<Booking>("/bookings", { method: "POST", body: JSON.stringify(payload) }),

  listBookings: (params: { role?: string; status?: BookingStatus | ""; page?: number; page_size?: number } = {}) =>
    request<Booking[]>(
      `/bookings${query({
        role: params.role,
        status_filter: params.status || undefined,
        page: params.page,
        page_size: params.page_size,
      })}`,
    ),

  approveBooking: (bookingId: string) =>
    request<Booking>(`/bookings/${bookingId}/approve`, { method: "POST" }),

  rejectBooking: (bookingId: string) =>
    request<Booking>(`/bookings/${bookingId}/reject`, { method: "POST" }),

  cancelBooking: (bookingId: string) =>
    request<Booking>(`/bookings/${bookingId}/cancel`, { method: "POST" }),

  syncBookingStatuses: () =>
    request<{ updated: number }>("/bookings/sync-status", { method: "POST" }),

  listNotifications: (params: { unread_only?: boolean; page_size?: number } = {}) =>
    request<AppNotification[]>(`/notifications${query(params)}`),

  markNotificationRead: (notificationId: string) =>
    request<AppNotification>(`/notifications/${notificationId}/read`, { method: "PATCH" }),

  markAllNotificationsRead: () =>
    request<{ updated: number }>("/notifications/read-all", { method: "POST" }),

  listConversations: () => request<Conversation[]>("/chat/conversations"),

  getConversation: (conversationId: string) =>
    request<ChatMessage[]>(`/chat/conversations/${conversationId}`),

  createConversation: (title = "New conversation") =>
    request<Conversation>(`/chat/conversations?title=${encodeURIComponent(title)}`, {
      method: "POST",
    }),

  deleteConversation: (conversationId: string) =>
    request<{ deleted: boolean }>(`/chat/conversations/${conversationId}`, { method: "DELETE" }),

  sendChatMessage: (message: string, conversationId?: string | null) =>
    request<ChatReply>("/chat/messages", {
      method: "POST",
      body: JSON.stringify({ message, conversation_id: conversationId ?? null }),
    }),

  adminStats: () => request<AdminStats>("/admin/stats"),

  adminListUsers: (params: { role?: UserRole; page?: number; page_size?: number } = {}) =>
    request<User[]>(`/admin/users${query(params)}`),

  adminUpdateUser: (
    userId: string,
    payload: { role?: UserRole; is_active?: boolean },
  ) => request<User>(`/admin/users/${userId}`, { method: "PATCH", body: JSON.stringify(payload) }),

  adminListItems: (params: { page?: number; page_size?: number } = {}) =>
    request<Item[]>(`/admin/items${query(params)}`),

  adminListBookings: (params: { status_filter?: BookingStatus; page?: number; page_size?: number } = {}) =>
    request<Booking[]>(`/admin/bookings${query(params)}`),
};
