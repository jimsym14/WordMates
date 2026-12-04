export type ChatMessageReplyPayload = {
  id: string;
  senderId: string;
  text: string;
};

export type ChatGifMediaPayload = {
  kind: 'gif';
  url: string;
  previewUrl?: string;
  width: number;
  height: number;
  alt?: string;
  giphyId?: string;
};

export type ChatStickerMediaPayload = {
  kind: 'sticker';
  stickerId: string;
  url: string;
  ephemeral?: boolean;
  width: number;
  height: number;
};

export type ChatMediaPayload = ChatGifMediaPayload | ChatStickerMediaPayload;

export type ChatGiftPayload = {
  giftId: string;
  packId: string;
  packName: string;
  itemCount: number;
  note: string;
  recipientId: string;
  senderName: string;
  coinsPaid: number;
  isDevGift?: boolean;
  claimedAt?: string | null;
  claimedBy?: string | null;
};

export type ChatMessagePayload = {
  id: string;
  senderId: string;
  text: string;
  media?: ChatMediaPayload | null;
  gift?: ChatGiftPayload | null;
  sentAt?: string | null;
  isSystem?: boolean;
  replyTo?: ChatMessageReplyPayload | null;
  clientMessageId?: string | null;
  reactions?: Record<string, string>;
};

