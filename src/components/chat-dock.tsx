"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight, MessageCircle, PanelLeftClose, PanelRightClose, X } from "lucide-react";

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

type BubblePosition = { x: number; y: number; tucked: "left" | "right" | null };
type StoredBubblePosition =
  | { x: number; y: number; tucked?: "left" | "right" | null }
  | { edge?: "right"; offsetY?: number };

const BUBBLE_SIZE = 54;
const TAB_W = 32;
const TAB_H = 56;
const EDGE_MARGIN_X = 10;
const MIN_TOP = 68;
const BOTTOM_MARGIN = 20;
const DEFAULT_STORED: StoredBubblePosition = { x: 9000, y: 9000, tucked: null };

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
  if (!raw || typeof raw !== "object") return { x: defaultX, y: defaultY, tucked: null };
  if ("x" in raw && "y" in raw && typeof raw.x === "number" && typeof raw.y === "number" && Number.isFinite(raw.x) && Number.isFinite(raw.y)) {
    const x = raw.x >= 8000 ? defaultX : raw.x;
    const y = raw.y >= 8000 ? defaultY : raw.y;
    const tucked = raw.tucked === "left" || raw.tucked === "right" ? raw.tucked : null;
    return {
      x: Math.min(maxX, Math.max(EDGE_MARGIN_X, x)),
      y: Math.min(maxY, Math.max(MIN_TOP, y)),
      tucked,
    };
  }
  if ("offsetY" in raw && typeof raw.offsetY === "number" && Number.isFinite(raw.offsetY)) {
    const y = raw.offsetY >= 8000 ? defaultY : raw.offsetY;
    return { x: defaultX, y: Math.min(maxY, Math.max(MIN_TOP, y)), tucked: null };
  }
  return { x: defaultX, y: defaultY, tucked: null };
}

function clampXY(x: number, y: number, vw: number, vh: number) {
  const maxX = Math.max(EDGE_MARGIN_X, vw - BUBBLE_SIZE - EDGE_MARGIN_X);
  const maxY = Math.max(MIN_TOP, vh - BUBBLE_SIZE - BOTTOM_MARGIN);
  return {
    x: Math.min(maxX, Math.max(EDGE_MARGIN_X, x)),
    y: Math.min(maxY, Math.max(MIN_TOP, y)),
  };
}

/**
 * Table talk during any game: a fluid, free-floating bubble you can drag and toss
 * anywhere inside the screen (or tuck flush against the left/right edge as a slim tab).
 * The outer wrapper owns ONLY `translate3d`, while unread shake runs strictly on the inner
 * button so nothing ever twitches or teleports.
 */
export function ChatDock({ context, availability, participantCount, participants, unreadCount = 0, onComposerFocusChange }: ChatDockProps) {
  const router = useRouter();
  const reduced = useReducedMotion();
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

  /* ── free 2D bubble position with 60/120fps direct DOM drag & edge-tuck ── */
  const [stored, setStored] = useLocalStorage<StoredBubblePosition>(`chatdock:${storageKeyFor(context)}`, DEFAULT_STORED);
  const [dragging, setDragging] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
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
    startedTucked: "left" | "right" | null;
  } | null>(null);

  const onDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (dragRef.current || !e.isPrimary || e.button !== 0) return;
    const now = performance.now();
    const startOriginX = pos.tucked === "left" ? 0 : pos.tucked === "right" ? Math.max(0, window.innerWidth - TAB_W) : pos.x;
    dragRef.current = {
      id: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: startOriginX,
      originY: pos.y,
      curX: startOriginX,
      curY: pos.y,
      lastX: e.clientX,
      lastY: e.clientY,
      lastT: now,
      vx: 0,
      vy: 0,
      moved: false,
      startedTucked: pos.tucked,
    };
    if (wrapRef.current) wrapRef.current.style.transition = "none";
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
    if (!d.moved && Math.hypot(dx, dy) < 6) return;
    if (!d.moved) {
      d.moved = true;
      setDragging(true);
    }
    const now = performance.now();
    const dt = Math.max(1, now - d.lastT);
    d.vx = d.vx * 0.55 + ((e.clientX - d.lastX) / dt) * 0.45;
    d.vy = d.vy * 0.55 + ((e.clientY - d.lastY) / dt) * 0.45;
    d.lastX = e.clientX;
    d.lastY = e.clientY;
    d.lastT = now;

    // Allow dragging slightly past horizontal edges so users can feel it tucking.
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const maxY = Math.max(MIN_TOP, vh - (d.startedTucked ? TAB_H : BUBBLE_SIZE) - BOTTOM_MARGIN);
    const nextX = d.startedTucked
      ? Math.min(vw - TAB_W, Math.max(0, d.originX + dx))
      : Math.min(vw - BUBBLE_SIZE + 26, Math.max(-26, d.originX + dx));
    const nextY = Math.min(maxY, Math.max(MIN_TOP, d.originY + dy));
    d.curX = nextX;
    d.curY = nextY;
    if (wrapRef.current) {
      wrapRef.current.style.transform = `translate3d(${nextX}px, ${nextY}px, 0)`;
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
    if (e.type === "pointercancel" || !d.moved) {
      if (wrapRef.current) {
        wrapRef.current.style.transform = `translate3d(${d.originX}px, ${d.originY}px, 0)`;
        wrapRef.current.style.transition = reduced ? "none" : "transform 260ms ease-out";
      }
      setDragging(false);
      return;
    }

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const dx = e.clientX - d.startClientX;

    // If starting tucked: drag >22px inward untucks into the free-floating bubble.
    if (d.startedTucked) {
      const untuck =
        (d.startedTucked === "left" && dx > 22) ||
        (d.startedTucked === "right" && dx < -22);
      const clampedY = clampXY(EDGE_MARGIN_X, d.curY, vw, vh).y;
      if (untuck) {
        const nextX = d.startedTucked === "left" ? 18 : Math.max(EDGE_MARGIN_X, vw - BUBBLE_SIZE - 18);
        setStored({ x: nextX, y: clampedY, tucked: null });
      } else {
        setStored({ x: d.startedTucked === "left" ? EDGE_MARGIN_X : Math.max(EDGE_MARGIN_X, vw - BUBBLE_SIZE - EDGE_MARGIN_X), y: clampedY, tucked: d.startedTucked });
      }
      setDragging(false);
      suppressClick.current = true;
      window.setTimeout(() => {
        suppressClick.current = false;
      }, 130);
      return;
    }

    const projectedRawX = d.curX + d.vx * 110;
    const projectedRawY = d.curY + d.vy * 110;
    const clamped = clampXY(projectedRawX, projectedRawY, vw, vh);

    // Tuck flush against left/right viewport edge if dropped close to or flicked past the edge.
    let nextTucked: "left" | "right" | null = null;
    if (d.curX <= EDGE_MARGIN_X + 2 || projectedRawX < -8) nextTucked = "left";
    else if (d.curX >= vw - BUBBLE_SIZE - EDGE_MARGIN_X - 2 || projectedRawX > vw - BUBBLE_SIZE + 8) nextTucked = "right";

    const targetX = nextTucked === "left" ? 0 : nextTucked === "right" ? Math.max(0, vw - TAB_W) : clamped.x;
    if (wrapRef.current) {
      wrapRef.current.style.transition = "transform 260ms cubic-bezier(0.22, 1.12, 0.36, 1)";
      wrapRef.current.style.transform = `translate3d(${targetX}px, ${clamped.y}px, 0)`;
    }
    setStored({ x: clamped.x, y: clamped.y, tucked: nextTucked });
    setDragging(false);
    suppressClick.current = true;
    window.setTimeout(() => {
      suppressClick.current = false;
    }, 130);
  };

  const tuckToEdge = (side: "left" | "right") => {
    setOpen(false);
    setStored({ x: side === "left" ? EDGE_MARGIN_X : Math.max(EDGE_MARGIN_X, vp.w - BUBBLE_SIZE - EDGE_MARGIN_X), y: pos.y, tucked: side });
  };

  /* ── room ── */
  const count = participants?.length ?? participantCount ?? (availability === "persistent" ? 2 : 0);
  const readyToChat = count >= 2;
  const room = useChatRoom({ context, enabled: readyToChat });
  const { messages, chatId, ready, refreshMessages } = room;

  const names = useMemo(() => Object.fromEntries((participants ?? []).map((p) => [p.id, p.displayName])), [participants]);
  const others = (participants ?? []).filter((p) => p.id !== userId);
  const title = others.length === 1 ? others[0].displayName : "Table talk";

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

  const [seenAt, setSeenAt] = useState(() => Date.now());
  useEffect(() => {
    if (open) void Promise.resolve().then(() => setSeenAt(Date.now()));
  }, [open, messages.at(-1)?.id, messages.at(-1)?.sentAt]);
  const fresh = open ? 0 : messages.filter((m) => m.senderId !== userId && m.sentAt && new Date(m.sentAt).getTime() > seenAt).length;
  const unread = Math.max(unreadCount, fresh);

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
  const onRightSide = pos.tucked ? pos.tucked === "right" : pos.x + BUBBLE_SIZE / 2 >= vp.w / 2;
  const aboveBubble = pos.y + BUBBLE_SIZE / 2 > vp.h / 2;
  // A bubble near the middle of a small tablet has less than one panel's width on either side.
  const panelInset = Math.max(12, Math.min(vp.w - 384 - 12, onRightSide ? vp.w - pos.x - BUBBLE_SIZE : pos.x));
  const deskStyle: CSSProperties = {
    ...(onRightSide
      ? { right: pos.tucked ? 12 : panelInset }
      : { left: pos.tucked ? 12 : panelInset }),
    ...(aboveBubble
      ? { bottom: Math.max(12, vp.h - pos.y + 10), maxHeight: Math.max(240, pos.y - 24) }
      : { top: pos.y + BUBBLE_SIZE + 10, maxHeight: Math.max(240, vp.h - (pos.y + BUBBLE_SIZE + 24)) }),
  };

  const renderX = open && pos.tucked ? pos.x : pos.tucked === "left" ? 0 : pos.tucked === "right" ? Math.max(0, vp.w - TAB_W) : pos.x;
  const showTucked = Boolean(pos.tucked && !open);

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            key="panel"
            initial={isPhone ? { y: "6%", opacity: 0 } : { scale: 0.92, opacity: 0 }}
            animate={isPhone ? { y: 0, opacity: 1 } : { scale: 1, opacity: 1 }}
            exit={isPhone ? { y: "6%", opacity: 0 } : { scale: 0.92, opacity: 0 }}
            transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 34 }}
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
              onJoinLink={(href) => {
                setOpen(false);
                router.push(href);
              }}
              actions={
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => tuckToEdge(onRightSide ? "right" : "left")}
                    title="Hide bubble to edge"
                    aria-label="Hide bubble to edge"
                    className={cn(
                      "grid h-9 w-9 shrink-0 place-items-center rounded-md",
                      others.length === 1 ? "border-2 border-ink bg-paper/95 shadow-print-sm" : "hover:bg-ink/[0.06]"
                    )}
                  >
                    {onRightSide ? <PanelRightClose className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
                  </button>
                  {!isPhone && (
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
                  )}
                </div>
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

      {/* Outer wrapper owns ONLY translate3d; inner button owns shake/scale so nothing twitches. */}
      {!(isPhone && open) && !(keyboardOpen && !open) && (
        <div
          ref={wrapRef}
          className="fixed left-0 top-0 z-[71] will-change-transform"
          style={{
            transform: `translate3d(${renderX}px, ${pos.y}px, 0)`,
            transition: dragging || reduced ? "none" : "transform 260ms cubic-bezier(0.22, 1.12, 0.36, 1)",
          }}
        >
          {showTucked ? (
            <button
              type="button"
              aria-label={unread ? `Show chat, ${unread} new` : "Show chat"}
              onClick={() => !suppressClick.current && setOpen(true)}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
              style={{ width: TAB_W, height: TAB_H }}
              className={cn(
                "relative flex touch-none select-none flex-col items-center justify-center gap-0.5 border-2 border-ink bg-sun text-on-sun shadow-print-sm [-webkit-touch-callout:none]",
                pos.tucked === "left" ? "rounded-r-2xl border-l-0" : "rounded-l-2xl border-r-0",
                dragging ? "cursor-grabbing scale-105" : "cursor-grab",
                unread > 0 && !dragging && "chat-tab-unread"
              )}
            >
              {pos.tucked === "left" ? <ChevronRight className="h-3.5 w-3.5" strokeWidth={3} /> : <ChevronLeft className="h-3.5 w-3.5" strokeWidth={3} />}
              <MessageCircle className="h-3.5 w-3.5" strokeWidth={2.5} />
              {unread > 0 && (
                <span
                  className={cn(
                    "absolute -top-2 grid h-5 min-w-5 place-items-center rounded-full border-2 border-ink bg-pink px-1 text-[0.6rem] font-black leading-none text-on-pink",
                    pos.tucked === "left" ? "-right-2" : "-left-2"
                  )}
                >
                  {unread > 9 ? "9+" : unread}
                </span>
              )}
            </button>
          ) : (
            <button
              type="button"
              aria-label={open ? "Close chat" : unread ? `Open chat, ${unread} new` : "Open chat"}
              aria-expanded={open}
              onClick={() => !suppressClick.current && setOpen((o) => !o)}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
              style={{ width: BUBBLE_SIZE, height: BUBBLE_SIZE }}
              className={cn(
                "relative grid touch-none select-none place-items-center rounded-full border-2 border-ink shadow-print transition-transform duration-150 [-webkit-touch-callout:none]",
                open ? "bg-ink text-paper" : "bg-sun text-on-sun",
                dragging ? "scale-105 cursor-grabbing" : "cursor-grab",
                !open && unread > 0 && !dragging && "chat-bubble-shake"
              )}
            >
              {open ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
              {!open && unread > 0 && (
                <span className="absolute -right-1 -top-1 grid h-6 min-w-6 place-items-center rounded-full border-2 border-ink bg-pink px-1 text-xs font-black text-on-pink">
                  {unread > 9 ? "9+" : unread}
                </span>
              )}
            </button>
          )}
        </div>
      )}
    </>
  );
}
