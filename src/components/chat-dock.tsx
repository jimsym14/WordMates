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

type BubblePosition = { x: number; y: number };
type StoredBubblePosition = BubblePosition | { edge?: "right"; offsetY?: number };

const BUBBLE_SIZE = 54;
const EDGE_MARGIN_X = 10;
const MIN_TOP = 68;
const BOTTOM_MARGIN = 20;
const DEFAULT_STORED: StoredBubblePosition = { x: 9000, y: 9000 };

const storageKeyFor = (d: ChatContextDescriptor) =>
  d.scope === "game"
    ? `game:${d.gameId ?? "unknown"}`
    : d.scope === "play"
      ? `play:${d.playId ?? "unknown"}`
      : d.scope === "lobby"
        ? `lobby:${d.lobbyId ?? "unknown"}`
        : `friend:${d.friendshipId ?? d.friendUserId ?? "unknown"}`;

function normalizeBubblePos(raw: StoredBubblePosition | null | undefined, vw: number, vh: number): BubblePosition {
  const maxX = Math.max(EDGE_MARGIN_X, vw - BUBBLE_SIZE - EDGE_MARGIN_X);
  const maxY = Math.max(MIN_TOP, vh - BUBBLE_SIZE - BOTTOM_MARGIN);
  const defaultX = Math.max(EDGE_MARGIN_X, vw - BUBBLE_SIZE - 14);
  const defaultY = Math.max(MIN_TOP, Math.min(maxY, vh - BUBBLE_SIZE - 140));
  if (!raw || typeof raw !== "object") return { x: defaultX, y: defaultY };
  if ("x" in raw && "y" in raw && typeof raw.x === "number" && typeof raw.y === "number" && Number.isFinite(raw.x) && Number.isFinite(raw.y)) {
    const x = raw.x >= 8000 ? defaultX : raw.x;
    const y = raw.y >= 8000 ? defaultY : raw.y;
    return {
      x: Math.min(maxX, Math.max(EDGE_MARGIN_X, x)),
      y: Math.min(maxY, Math.max(MIN_TOP, y)),
    };
  }
  // Legacy migration from `{ edge: "right", offsetY }`
  if ("offsetY" in raw && typeof raw.offsetY === "number" && Number.isFinite(raw.offsetY)) {
    const y = raw.offsetY >= 8000 ? defaultY : raw.offsetY;
    return {
      x: defaultX,
      y: Math.min(maxY, Math.max(MIN_TOP, y)),
    };
  }
  return { x: defaultX, y: defaultY };
}

function clampXY(x: number, y: number, vw: number, vh: number): BubblePosition {
  const maxX = Math.max(EDGE_MARGIN_X, vw - BUBBLE_SIZE - EDGE_MARGIN_X);
  const maxY = Math.max(MIN_TOP, vh - BUBBLE_SIZE - BOTTOM_MARGIN);
  return {
    x: Math.min(maxX, Math.max(EDGE_MARGIN_X, x)),
    y: Math.min(maxY, Math.max(MIN_TOP, y)),
  };
}

/**
 * Table talk during any game: a fluid, free-floating bubble you can drag and toss
 * anywhere inside the screen at 60/120fps with smooth momentum glide.
 * Tap it and the conversation opens:
 *  - phones: edge to edge over the *visible* screen, so the keyboard pushes
 *    nothing off and the composer sits right on top of it
 *  - wider screens: a card anchored cleanly next to the bubble on the open side
 */
export function ChatDock({ context, availability, participantCount, participants, unreadCount = 0, onComposerFocusChange }: ChatDockProps) {
  const { userId } = useFirebase();
  const [open, setOpen] = useState(false);
  const [isPhone, setIsPhone] = useState(false);
  const [vp, setVp] = useState({ w: 1200, h: 800 });
  const { keyboardOpen } = useVisualViewport();
  useScrollLock(open && isPhone);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px), (pointer: coarse) and (max-height: 520px)");
    const check = () => {
      setIsPhone(mq.matches);
      setVp({ w: window.innerWidth, h: window.innerHeight });
    };
    check();
    mq.addEventListener("change", check);
    window.addEventListener("resize", check);
    return () => {
      mq.removeEventListener("change", check);
      window.removeEventListener("resize", check);
    };
  }, []);

  /* ── free 2D bubble position with 60/120fps direct DOM drag & momentum glide ── */
  const [stored, setStored] = useLocalStorage<StoredBubblePosition>(`chatdock:${storageKeyFor(context)}`, DEFAULT_STORED);
  const [dragging, setDragging] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);
  const suppressClick = useRef(false);
  const pos = useMemo(() => normalizeBubblePos(stored, vp.w, vp.h), [stored, vp.w, vp.h]);

  const dragRef = useRef<{
    id: number;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
    curX: number;
    curY: number;
    lastX: number;
    lastY: number;
    lastT: number;
    vx: number;
    vy: number;
    moved: boolean;
  } | null>(null);

  const onDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const now = performance.now();
    dragRef.current = {
      id: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: pos.x,
      originY: pos.y,
      curX: pos.x,
      curY: pos.y,
      lastX: e.clientX,
      lastY: e.clientY,
      lastT: now,
      vx: 0,
      vy: 0,
      moved: false,
    };
    if (btnRef.current) {
      btnRef.current.style.transition = "none";
    }
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      /* ignore */
    }
  };

  const onMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.startClientX;
    const dy = e.clientY - d.startClientY;
    if (!d.moved && Math.hypot(dx, dy) < 5) return;
    if (!d.moved) {
      d.moved = true;
      setDragging(true);
    }
    const now = performance.now();
    const dt = Math.max(1, now - d.lastT);
    const ivx = (e.clientX - d.lastX) / dt;
    const ivy = (e.clientY - d.lastY) / dt;
    d.vx = d.vx * 0.55 + ivx * 0.45;
    d.vy = d.vy * 0.55 + ivy * 0.45;
    d.lastX = e.clientX;
    d.lastY = e.clientY;
    d.lastT = now;

    const next = clampXY(d.originX + dx, d.originY + dy, window.innerWidth, window.innerHeight);
    d.curX = next.x;
    d.curY = next.y;
    if (btnRef.current) {
      btnRef.current.style.transform = `translate3d(${next.x}px, ${next.y}px, 0) scale(1.08)`;
    }
  };

  const onUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId) return;
    dragRef.current = null;
    try {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    } catch {
      /* ignore */
    }
    if (!d.moved) {
      setDragging(false);
      return;
    }
    // Smooth momentum projection clamped inside the viewport
    const projected = clampXY(
      d.curX + d.vx * 110,
      d.curY + d.vy * 110,
      window.innerWidth,
      window.innerHeight
    );
    if (btnRef.current) {
      btnRef.current.style.transition = "transform 280ms cubic-bezier(0.22, 1.12, 0.36, 1)";
      btnRef.current.style.transform = `translate3d(${projected.x}px, ${projected.y}px, 0) scale(1)`;
    }
    setStored(projected);
    setDragging(false);
    suppressClick.current = true;
    window.setTimeout(() => {
      suppressClick.current = false;
    }, 130);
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
  const onRightSide = pos.x + BUBBLE_SIZE / 2 >= vp.w / 2;
  const aboveBubble = pos.y + BUBBLE_SIZE / 2 > vp.h / 2;
  const deskStyle: CSSProperties = {
    ...(onRightSide
      ? { right: Math.max(12, vp.w - pos.x - BUBBLE_SIZE) }
      : { left: Math.max(12, pos.x) }),
    ...(aboveBubble
      ? { bottom: Math.max(12, vp.h - pos.y + 10), maxHeight: Math.max(240, pos.y - 24) }
      : { top: pos.y + BUBBLE_SIZE + 10, maxHeight: Math.max(240, vp.h - (pos.y + BUBBLE_SIZE + 24)) }),
  };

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
              isPhone
                ? "inset-x-0"
                : cn(
                    "h-[min(72dvh,34rem)] w-[min(24rem,calc(100vw-2rem))] rounded-xl border-2 border-ink shadow-print",
                    onRightSide
                      ? aboveBubble
                        ? "origin-bottom-right"
                        : "origin-top-right"
                      : aboveBubble
                        ? "origin-bottom-left"
                        : "origin-top-left"
                  )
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

      {/* Free-floating 2D chat bubble. Hidden on phones while the chat covers the screen or keyboard is out. */}
      {!(isPhone && open) && !(keyboardOpen && !open) && (
        <button
          ref={btnRef}
          type="button"
          aria-label={open ? "Close chat" : unread ? `Open chat, ${unread} new` : "Open chat"}
          aria-expanded={open}
          onClick={() => !suppressClick.current && setOpen((o) => !o)}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          className={cn(
            "fixed left-0 top-0 z-[71] grid touch-none select-none place-items-center rounded-full border-2 border-ink shadow-print will-change-transform [-webkit-touch-callout:none]",
            open ? "bg-ink text-paper" : "bg-sun text-on-sun",
            dragging ? "cursor-grabbing" : "cursor-grab transition-transform duration-200 ease-[cubic-bezier(0.22,1.12,0.36,1)]",
            !open && unread > 0 && !dragging && "animate-bounce"
          )}
          style={{
            width: BUBBLE_SIZE,
            height: BUBBLE_SIZE,
            transform: `translate3d(${pos.x}px, ${pos.y}px, 0) scale(1)`,
          }}
        >
          {open ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
          {!open && unread > 0 && (
            <span className="absolute -right-1 -top-1 grid h-6 min-w-6 place-items-center rounded-full border-2 border-ink bg-pink px-1 text-xs font-black text-on-pink">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </button>
      )}
    </>
  );
}
