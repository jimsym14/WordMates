"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { MessageCircle, X } from "lucide-react";

import type { ChatAvailability, ChatContextDescriptor } from "@/types/social";
import { cn } from "@/lib/utils";
import { useChatRoom } from "@/hooks/use-chat-room";
import { useFirebase } from "@/components/firebase-provider";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { useScrollLock } from "@/hooks/use-scroll-lock";
import { useVisualViewport } from "@/hooks/use-visual-viewport";
import { socialPost } from "@/lib/social-client";
import { ChatThread } from "@/components/chat/chat-thread";

export type ChatParticipantSummary = {
  id: string;
  displayName: string;
  photoURL?: string | null;
  emoji?: string;
  isSelf?: boolean;
};

export type ChatDockProps = {
  context: ChatContextDescriptor;
  availability: ChatAvailability;
  participantCount?: number;
  participants?: ChatParticipantSummary[];
  unreadCount?: number;
  onComposerFocusChange?: (focused: boolean) => void;
};

type BubblePosition = { edge: "right"; offsetY: number };

const BUBBLE_SIZE = 56;
const EDGE_PADDING = 16;
const defaultBubblePosition: BubblePosition = { edge: "right", offsetY: 9000 };

const storageKeyFor = (d: ChatContextDescriptor) =>
  d.scope === "game" ? `game:${d.gameId ?? "unknown"}` : d.scope === "lobby" ? `lobby:${d.lobbyId ?? "unknown"}` : `friend:${d.friendshipId ?? d.friendUserId ?? "unknown"}`;

/**
 * Table talk during a game: a bubble you can drag up and down the right edge.
 * Tap it and the conversation opens:
 *  - phones: edge to edge over the *visible* screen, so the keyboard pushes
 *    nothing off and the composer sits right on top of it
 *  - wider screens: a card next to the bubble, leaving the board in view
 */
export function ChatDock({ context, availability, participantCount, participants, unreadCount = 0, onComposerFocusChange }: ChatDockProps) {
  const { userId } = useFirebase();
  const [open, setOpen] = useState(false);
  const [isPhone, setIsPhone] = useState(false);
  const { keyboardOpen } = useVisualViewport();
  useScrollLock(open && isPhone);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px), (pointer: coarse) and (max-height: 520px)");
    const check = () => setIsPhone(mq.matches);
    check();
    mq.addEventListener("change", check);
    return () => mq.removeEventListener("change", check);
  }, []);

  /* ── bubble position, persisted per room ── */
  const [stored, setStored] = useLocalStorage<BubblePosition>(`chatdock:${storageKeyFor(context)}`, defaultBubblePosition);
  const [dragPos, setDragPos] = useState<BubblePosition | null>(null);
  const drag = useRef<{ id: number; y0: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const clamp = useCallback((p: BubblePosition): BubblePosition => {
    if (typeof window === "undefined") return p;
    return { edge: "right", offsetY: Math.min(window.innerHeight - BUBBLE_SIZE - EDGE_PADDING - 72, Math.max(EDGE_PADDING + 64, p.offsetY)) };
  }, []);
  const pos = clamp(dragPos ?? stored);

  const onDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    drag.current = { id: e.pointerId, y0: e.clientY, moved: false };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved && Math.abs(e.clientY - d.y0) < 6) return;
    d.moved = true;
    setDragPos(clamp({ edge: "right", offsetY: e.clientY - BUBBLE_SIZE / 2 }));
  };
  const onUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (d.moved && dragPos) {
      setStored(dragPos);
      suppressClick.current = true;
      window.setTimeout(() => (suppressClick.current = false), 120);
    }
    setDragPos(null);
  };

  /* ── room ── */
  const count = participants?.length ?? participantCount ?? (availability === "persistent" ? 2 : 0);
  const readyToChat = count >= 2;
  const room = useChatRoom({ context, enabled: readyToChat });
  const { messages, chatId, ready, refreshMessages } = room;

  const names = useMemo(() => Object.fromEntries((participants ?? []).map((p) => [p.id, p.displayName])), [participants]);
  const others = (participants ?? []).filter((p) => p.id !== userId);
  const title = others.length === 1 ? others[0].displayName : "Table talk";

  // Tell the server who's looking, so unread counts stay right.
  const presence = useRef<"enter" | "leave">("leave");
  useEffect(() => {
    if (!chatId || !ready) return;
    const want = open ? "enter" : "leave";
    if (presence.current === want) return;
    presence.current = want;
    void socialPost("/api/chats/enter", { chatId, action: want })
      .then(() => (want === "enter" ? refreshMessages() : undefined))
      .catch(() => undefined);
  }, [chatId, open, ready, refreshMessages]);
  useEffect(
    () => () => {
      if (presence.current === "enter" && chatId) void socialPost("/api/chats/enter", { chatId, action: "leave" }).catch(() => undefined);
    },
    [chatId]
  );

  // Unread since the panel was last open.
  const [seenAt, setSeenAt] = useState(() => Date.now());
  useEffect(() => {
    if (open) void Promise.resolve().then(() => setSeenAt(Date.now()));
  }, [open, messages.length]);
  const fresh = open ? 0 : messages.filter((m) => m.senderId !== userId && m.sentAt && new Date(m.sentAt).getTime() > seenAt).length;
  const unread = Math.max(unreadCount, fresh);

  // Escape closes on desktop.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const focusOut = useRef(false);
  const notify = (f: boolean) => {
    if (focusOut.current === f) return;
    focusOut.current = f;
    onComposerFocusChange?.(f);
  };
  useEffect(() => () => notify(false), []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!readyToChat) return null;

  const phoneStyle: CSSProperties = { top: "var(--app-top, 0px)", height: "var(--app-h, 100dvh)" };
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const aboveBubble = pos.offsetY > vh / 2;
  const deskStyle: CSSProperties = aboveBubble
    ? { right: EDGE_PADDING, bottom: `calc(100dvh - ${pos.offsetY}px + 12px)`, maxHeight: Math.max(240, pos.offsetY - EDGE_PADDING - 12) }
    : { right: EDGE_PADDING, top: pos.offsetY + BUBBLE_SIZE + 12, maxHeight: Math.max(240, vh - (pos.offsetY + BUBBLE_SIZE + 12) - EDGE_PADDING) };

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            key="panel"
            initial={isPhone ? { y: "6%", opacity: 0 } : { scale: 0.92, opacity: 0 }}
            animate={isPhone ? { y: 0, opacity: 1 } : { scale: 1, opacity: 1 }}
            exit={isPhone ? { y: "6%", opacity: 0 } : { scale: 0.92, opacity: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 34 }}
            className={cn(
              "fixed z-[70] overflow-hidden bg-paper",
              isPhone ? "inset-x-0" : "h-[min(72dvh,34rem)] w-[min(24rem,calc(100vw-2rem))] origin-bottom-right rounded-xl border-2 border-ink shadow-print"
            )}
            style={isPhone ? phoneStyle : deskStyle}
            onFocusCapture={(e) => (e.target as HTMLElement).tagName === "TEXTAREA" && notify(true)}
            onBlurCapture={(e) => (e.target as HTMLElement).tagName === "TEXTAREA" && notify(false)}
            role="dialog"
            aria-label="Game chat"
          >
            <ChatThread
              room={room}
              title={title}
              subtitle={<span className="text-ink-soft">{others.length > 1 ? `${others.length + 1} at the table` : "At the table"}</span>}
              onBack={isPhone ? () => setOpen(false) : undefined}
              backLabel="Back to the game"
              actions={
                !isPhone && (
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className={cn(
                      "grid h-9 w-9 shrink-0 place-items-center rounded-md",
                      others.length === 1 ? "border-2 border-ink bg-paper/95 shadow-print-sm" : "hover:bg-ink/[0.06]"
                    )}
                    aria-label="Close chat"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )
              }
              names={names}
              partnerId={others.length === 1 ? others[0].id : undefined}
              placeholder="Say something"
              disabled={availability === "guest-blocked"}
              disabledNote="Sign in to chat"
              className={cn(isPhone && "pt-[env(safe-area-inset-top)]")}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* The bubble. Hidden on phones while the chat covers the screen. */}
      {!(isPhone && open) && !(keyboardOpen && !open) && (
        <motion.button
          type="button"
          aria-label={open ? "Close chat" : unread ? `Open chat, ${unread} new` : "Open chat"}
          aria-expanded={open}
          onClick={() => !suppressClick.current && setOpen((o) => !o)}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          initial={{ scale: 0.6, opacity: 0 }}
          animate={unread ? { scale: [1, 1.12, 1], rotate: [0, -10, 10, 0], opacity: 1 } : { scale: 1, rotate: 0, opacity: 1 }}
          whileTap={{ scale: 0.88 }}
          transition={{ type: "spring", stiffness: 400, damping: 20 }}
          className={cn(
            "fixed z-[71] grid touch-none place-items-center rounded-full border-2 border-ink shadow-print [-webkit-touch-callout:none]",
            open ? "bg-ink text-paper" : "bg-sun text-on-sun",
            dragPos && "cursor-grabbing"
          )}
          style={{ width: BUBBLE_SIZE, height: BUBBLE_SIZE, right: EDGE_PADDING, top: pos.offsetY }}
        >
          {open ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
          {!open && unread > 0 && (
            <span className="absolute -right-1 -top-1 grid h-6 min-w-6 place-items-center rounded-full border-2 border-ink bg-pink px-1 text-xs font-black text-on-pink">{unread > 9 ? "9+" : unread}</span>
          )}
        </motion.button>
      )}
    </>
  );
}
