"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useAuth } from "@/components/auth-provider";
import { Icon } from "@/components/icons";
import { Notice, Spinner } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { money, relativeTime } from "@/lib/format";
import type { ChatMessage, Conversation } from "@/lib/types";

type SeenItem = { id: string; name: string; daily_price: number };

type DisplayMessage = ChatMessage & {
  toolsUsed?: string[];
  items?: SeenItem[];
};

const SUGGESTIONS = [
  { icon: "camera" as const, text: "Find a camera for a wedding under $60 a day" },
  { icon: "wrench" as const, text: "I need a power drill this weekend" },
  { icon: "zap" as const, text: "Which of my listings has pending requests?" },
  { icon: "calendar" as const, text: "Show my upcoming bookings" },
];

function parseSeenItems(data: Record<string, unknown> | null | undefined): SeenItem[] {
  const raw = data?.last_seen_items;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (entry): entry is Record<string, unknown> =>
        Boolean(entry) && typeof entry === "object" && typeof (entry as Record<string, unknown>).id === "string",
    )
    .map((entry) => ({
      id: String(entry.id),
      name: typeof entry.name === "string" ? entry.name : "Listing",
      daily_price: typeof entry.daily_price === "number" ? entry.daily_price : 0,
    }));
}

export default function AssistantPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [loadingChat, setLoadingChat] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace(`/login?next=${encodeURIComponent("/assistant")}`);
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    api
      .listConversations()
      .then((result) => {
        if (!cancelled) setConversations(result.data);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  async function refreshConversations() {
    try {
      const result = await api.listConversations();
      setConversations(result.data);
    } catch {
      // Sidebar refresh is best-effort.
    }
  }

  async function openConversation(conversationId: string) {
    if (busy) return;
    setSidebarOpen(false);
    setError("");
    setActiveId(conversationId);
    setLoadingChat(true);
    try {
      const result = await api.getConversation(conversationId);
      setMessages(result.data.filter((message) => message.role === "user" || message.role === "assistant"));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load that conversation.");
      setMessages([]);
    } finally {
      setLoadingChat(false);
    }
  }

  function newChat() {
    if (busy) return;
    setSidebarOpen(false);
    setActiveId(null);
    setMessages([]);
    setError("");
    inputRef.current?.focus();
  }

  async function deleteConversation(conversationId: string) {
    try {
      await api.deleteConversation(conversationId);
      setConversations((previous) => previous.filter((entry) => entry.id !== conversationId));
      if (activeId === conversationId) {
        setActiveId(null);
        setMessages([]);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not delete the conversation.");
    }
  }

  async function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    setError("");
    setInput("");
    setMessages((previous) => [
      ...previous,
      { id: `local-${Date.now()}`, role: "user", content: trimmed, intent: null, created_at: new Date().toISOString() },
    ]);
    setBusy(true);
    try {
      const result = await api.sendChatMessage(trimmed, activeId);
      const reply = result.data;
      setMessages((previous) => [
        ...previous,
        {
          id: `reply-${Date.now()}`,
          role: "assistant",
          content: reply.reply,
          intent: reply.intent,
          created_at: new Date().toISOString(),
          toolsUsed: reply.tools_used,
          items: parseSeenItems(reply.data),
        },
      ]);
      if (!activeId) setActiveId(reply.conversation_id);
      void refreshConversations();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "The assistant could not reply. Try again.");
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void send(input);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void send(input);
    }
  }

  if (authLoading || !user) {
    return (
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-5 py-24 text-sm text-moss sm:px-8">
        <Spinner /> Checking your session…
      </div>
    );
  }

  return (
    <div className="relative mx-auto flex h-[calc(100vh-72px)] w-full max-w-7xl">
      {sidebarOpen ? (
        <button
          type="button"
          className="fixed inset-0 top-[72px] z-30 bg-ink/30 md:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close conversations"
        />
      ) : null}

      <aside
        className={`fixed inset-y-0 top-[72px] z-40 flex w-72 flex-col border-r border-line bg-cream transition-transform duration-200 md:static md:z-auto md:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between gap-2 px-4 pb-3 pt-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-moss">Conversations</p>
          <button
            type="button"
            onClick={newChat}
            className="inline-flex items-center gap-1 rounded-full bg-forest px-3 py-1.5 text-xs font-semibold text-cream transition hover:bg-forest-soft"
          >
            <Icon name="plus" className="h-3.5 w-3.5" /> New
          </button>
        </div>
        <div className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
          {conversations.length === 0 ? (
            <p className="px-2 py-6 text-xs leading-relaxed text-moss">
              No conversations yet. Ask anything about renting — your chats will be saved here.
            </p>
          ) : (
            conversations.map((conversation) => (
              <div
                key={conversation.id}
                className={`group flex items-center gap-1 rounded-xl transition ${
                  activeId === conversation.id ? "bg-forest/8" : "hover:bg-paper"
                }`}
              >
                <button
                  type="button"
                  onClick={() => openConversation(conversation.id)}
                  className="min-w-0 flex-1 px-3 py-2.5 text-left"
                >
                  <span className={`block truncate text-sm ${activeId === conversation.id ? "font-semibold text-forest" : "text-ink"}`}>
                    {conversation.title}
                  </span>
                  <span className="block text-[11px] text-moss/70">{relativeTime(conversation.updated_at)}</span>
                </button>
                <button
                  type="button"
                  onClick={() => deleteConversation(conversation.id)}
                  className="mr-1.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-moss opacity-0 transition hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100"
                  aria-label={`Delete "${conversation.title}"`}
                >
                  <Icon name="trash" className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </aside>

      <section className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-3 border-b border-line px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="grid h-9 w-9 place-items-center rounded-full border border-line bg-paper text-ink md:hidden"
            aria-label="Open conversations"
          >
            <Icon name="menu" className="h-4 w-4" />
          </button>
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-forest text-lime">
            <Icon name="sparkle" className="h-[18px] w-[18px]" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-ink">Rentify Assistant</p>
            <p className="truncate text-[11px] text-moss">Searches listings, checks dates and drafts bookings</p>
          </div>
          <button
            type="button"
            onClick={newChat}
            className="hidden items-center gap-1.5 rounded-full border border-line bg-paper px-4 py-2 text-xs font-semibold text-ink transition hover:border-forest/40 sm:inline-flex"
          >
            <Icon name="plus" className="h-3.5 w-3.5" /> New chat
          </button>
        </div>

        <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
          {loadingChat ? (
            <div className="flex items-center gap-3 py-16 text-sm text-moss">
              <Spinner /> Loading conversation…
            </div>
          ) : messages.length === 0 ? (
            <div className="mx-auto flex h-full max-w-lg flex-col items-center justify-center text-center">
              <span className="soft-glow grid h-16 w-16 place-items-center rounded-3xl bg-forest text-lime">
                <Icon name="sparkle" className="h-7 w-7" />
              </span>
              <h1 className="mt-6 font-display text-3xl tracking-tight text-ink">What do you need today?</h1>
              <p className="mt-2 text-sm leading-relaxed text-moss">
                Describe it in plain language — the assistant turns it into a real search, checks availability and can
                start a booking for you.
              </p>
              <div className="mt-7 grid w-full gap-2 sm:grid-cols-2">
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion.text}
                    type="button"
                    onClick={() => void send(suggestion.text)}
                    className="flex items-center gap-2.5 rounded-2xl border border-line bg-paper px-4 py-3 text-left text-sm text-ink transition hover:-translate-y-0.5 hover:border-forest/30"
                  >
                    <Icon name={suggestion.icon} className="h-4 w-4 shrink-0 text-forest" />
                    {suggestion.text}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-2xl space-y-5">
              {messages.map((message) =>
                message.role === "user" ? (
                  <div key={message.id} className="flex justify-end">
                    <div className="max-w-[85%] whitespace-pre-line rounded-3xl rounded-br-lg bg-forest px-[18px] py-3 text-sm leading-relaxed text-cream">
                      {message.content}
                    </div>
                  </div>
                ) : (
                  <div key={message.id} className="flex items-start gap-3">
                    <span className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-forest text-lime">
                      <Icon name="sparkle" className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 max-w-[85%]">
                      <div className="whitespace-pre-line rounded-3xl rounded-tl-lg border border-line bg-paper px-[18px] py-3 text-sm leading-relaxed text-ink">
                        {message.content}
                      </div>
                      {message.items && message.items.length > 0 ? (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {message.items.map((item) => (
                            <Link
                              key={item.id}
                              href={`/items/${item.id}`}
                              className="inline-flex items-center gap-1.5 rounded-full border border-forest/20 bg-paper px-3 py-1.5 text-xs font-semibold text-forest transition hover:border-forest/50"
                            >
                              <Icon name="tag" className="h-3 w-3" />
                              <span className="max-w-40 truncate">{item.name}</span>
                              {item.daily_price > 0 ? (
                                <span className="text-moss">{money(item.daily_price)}/day</span>
                              ) : null}
                              <Icon name="arrow-up-right" className="h-3 w-3" />
                            </Link>
                          ))}
                        </div>
                      ) : null}
                      {message.toolsUsed && message.toolsUsed.length > 0 ? (
                        <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] uppercase tracking-[0.12em] text-moss/70">
                          <Icon name="zap" className="h-3 w-3" />
                          {message.toolsUsed.join(" · ")}
                        </p>
                      ) : null}
                    </div>
                  </div>
                ),
              )}
              {busy ? (
                <div className="flex items-start gap-3">
                  <span className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-forest text-lime">
                    <Icon name="sparkle" className="h-4 w-4" />
                  </span>
                  <div className="flex items-center gap-2 rounded-3xl rounded-tl-lg border border-line bg-paper px-4 py-3 text-sm text-moss">
                    <Spinner /> Searching, checking dates, thinking…
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </div>

        <div className="border-t border-line px-4 py-4 sm:px-6">
          <div className="mx-auto max-w-2xl">
            {error ? <div className="mb-3"><Notice>{error}</Notice></div> : null}
            <form onSubmit={onSubmit} className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                rows={1}
                value={input}
                maxLength={4000}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={onKeyDown}
                placeholder="Ask for gear, dates, prices — or about your own listings…"
                className="max-h-40 min-h-[50px] w-full resize-none rounded-3xl border border-line bg-paper px-5 py-3.5 text-sm text-ink outline-none transition placeholder:text-moss/60 focus:border-forest focus:ring-4 focus:ring-forest/10"
                aria-label="Message the assistant"
              />
              <button
                type="submit"
                disabled={busy || !input.trim()}
                className="grid h-[50px] w-[50px] shrink-0 place-items-center rounded-full bg-lime text-forest transition hover:bg-[#e4fa86] disabled:cursor-not-allowed disabled:opacity-50"
                aria-label="Send message"
              >
                {busy ? <Spinner /> : <Icon name="send" className="h-5 w-5" />}
              </button>
            </form>
            <p className="mt-2 text-center text-[10px] text-moss/60">
              Enter to send · Shift+Enter for a new line · The assistant only handles rental topics
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
