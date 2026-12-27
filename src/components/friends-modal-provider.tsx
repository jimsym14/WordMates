"use client";

import type { ReactNode } from "react";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { collection, onSnapshot, query, where } from "firebase/firestore";

import { FriendsModal } from "@/components/friends-modal";
import { useFirebase } from "@/components/firebase-provider";
import { isGuestProfile } from "@/types/user";
import { useToast } from "@/hooks/use-toast";
import { socialGet } from "@/lib/social-client";
import { FRIEND_REQUESTS_COLLECTION, NOTIFICATIONS_COLLECTION } from "@/lib/social/constants";
import type { FriendRequestSummary } from "@/types/social";

import { useUnreadChats } from "@/hooks/use-unread-chats";
import { useSound } from "@/components/sound-provider";

export type FriendsModalContextValue = {
  openFriendsModal: () => void;
  setFriendsModalOpen: (open: boolean) => void;
  isFriendsModalOpen: boolean;
  pendingRequestCount: number;
  unreadChatCount: number;
  unreadChatIds: Set<string>;
  refreshPendingRequests: () => Promise<void>;
  setOnOpenInviteSettings: (callback: (friendId: string, username: string, passcode: string) => void) => void;
};

const FriendsModalContext = createContext<FriendsModalContextValue | undefined>(undefined);

export function FriendsModalProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const { user, profile, db } = useFirebase();
  const router = useRouter();
  const { toast } = useToast();
  const guest = profile ? isGuestProfile(profile) : false;
  const [pendingRequestCount, setPendingRequestCount] = useState(0);
  const { totalUnread: unreadChatCount, unreadChatIds } = useUnreadChats();
  const canUseFriends = Boolean(user) && !guest;
  const [inviteSettingsCallback, setInviteSettingsCallback] = useState<((friendId: string, username: string, passcode: string) => void) | null>(null);
  const { playSound } = useSound();

  const openFriendsModal = useCallback(() => {
    if (!user) {
      router.push("/login");
      return;
    }
    if (guest) {
      toast({
        title: "Sign up to add friends",
        description: "Guest accounts can’t add friends or chat.",
      });
      return;
    }
    playSound("pop_tap");
    setOpen(true);
  }, [guest, router, toast, user, playSound]);

  const refreshPendingRequests = useCallback(async () => {
    if (!canUseFriends) {
      setPendingRequestCount(0);
      return;
    }
    try {
      const response = await socialGet<{ requests: FriendRequestSummary[] }>(
        "/api/friends/requests?direction=incoming"
      );
      const pending = response.requests?.filter((request) => request.status === "pending").length ?? 0;
      setPendingRequestCount(pending);
    } catch (error) {
      console.warn("Failed to refresh pending friend requests", error);
    }
  }, [canUseFriends]);

  const setOnOpenInviteSettings = useCallback((callback: (friendId: string, username: string, passcode: string) => void) => {
    setInviteSettingsCallback(() => callback);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refreshPendingRequests();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refreshPendingRequests]);

  // Watch unread friend notifications (allowed by firestore.rules, equality-only) + focus refresh so badge stays live without Socket.IO.
  useEffect(() => {
    if (!canUseFriends || !db || !user) {
      setPendingRequestCount(0);
      return;
    }
    const q = query(
      collection(db, NOTIFICATIONS_COLLECTION),
      where("userId", "==", user.uid),
      where("read", "==", false)
    );
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const hasFriendNotif = snapshot.docs.some((d) => {
          const t = d.data()?.type;
          return t === "friend-request" || t === "friend-accept";
        });
        if (hasFriendNotif) void refreshPendingRequests();
      },
      () => undefined
    );
    const onFocus = () => void refreshPendingRequests();
    window.addEventListener("focus", onFocus);
    return () => {
      unsub();
      window.removeEventListener("focus", onFocus);
    };
  }, [canUseFriends, db, user, refreshPendingRequests]);

  const value = useMemo(
    () => ({
      openFriendsModal,
      setFriendsModalOpen: setOpen,
      isFriendsModalOpen: open,
      pendingRequestCount,
      unreadChatCount,
      unreadChatIds,
      refreshPendingRequests,
      setOnOpenInviteSettings,
    }),
    [open, openFriendsModal, pendingRequestCount, unreadChatCount, unreadChatIds, refreshPendingRequests, setOnOpenInviteSettings]
  );

  return (
    <FriendsModalContext.Provider value={value}>
      {children}
      <FriendsModal
        open={open}
        onOpenChange={setOpen}
        onPendingCountChange={setPendingRequestCount}
        refreshPendingRequests={refreshPendingRequests}
        unreadChatIds={unreadChatIds}
        onOpenInviteSettings={inviteSettingsCallback || undefined}
      />
    </FriendsModalContext.Provider>
  );
}

export function useFriendsModal() {
  const context = useContext(FriendsModalContext);
  if (!context) {
    throw new Error("useFriendsModal must be used within a FriendsModalProvider");
  }
  return context;
}
