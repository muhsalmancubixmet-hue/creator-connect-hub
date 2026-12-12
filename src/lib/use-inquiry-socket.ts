import { useEffect, useRef, useState, useCallback } from "react";

export interface ChatMessagePayload {
  id: string;
  inquiry_id: string;
  sender_id: string;
  sender_role: "creator" | "business" | "admin";
  sender_name: string;
  sender_avatar?: string;
  body: string;
  attachment_url?: string;
  is_read: boolean;
  created_at: string;
  is_me?: boolean;
}

interface UseInquirySocketOptions {
  inquiryId?: string | null;
  token?: string | null;
  onNewMessage?: (message: ChatMessagePayload) => void;
  onMessagesRead?: (readerId: string) => void;
  onTyping?: (data: { userId: string; senderName: string; isTyping: boolean }) => void;
  onError?: (error: { code?: string; detail: string }) => void;
}

const MAX_RECONNECT_ATTEMPTS = 6;
const BASE_RECONNECT_MS = 1000;
const MAX_RECONNECT_MS = 30000;

function getWsBaseUrl(): string {
  const envWs = (import.meta as any).env?.VITE_WS_URL;
  if (envWs) {
    return envWs.replace(/\/+$/, "");
  }
  if (typeof window !== "undefined") {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const host = window.location.hostname || "127.0.0.1";
    return `${protocol}//${host}:8000`;
  }
  return "ws://127.0.0.1:8000";
}

export function useInquirySocket({
  inquiryId,
  token,
  onNewMessage,
  onMessagesRead,
  onTyping,
  onError,
}: UseInquirySocketOptions) {
  const [isConnected, setIsConnected] = useState(false);
  const socketRef = useRef<WebSocket | null>(null);
  const pendingMarkReadRef = useRef(false);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectAttemptRef = useRef(0);

  const onNewMessageRef = useRef(onNewMessage);
  const onMessagesReadRef = useRef(onMessagesRead);
  const onTypingRef = useRef(onTyping);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onNewMessageRef.current = onNewMessage;
    onMessagesReadRef.current = onMessagesRead;
    onTypingRef.current = onTyping;
    onErrorRef.current = onError;
  }, [onNewMessage, onMessagesRead, onTyping, onError]);

  useEffect(() => {
    if (!inquiryId || !token || inquiryId === "empty") {
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (socketRef.current) {
        socketRef.current.close();
        socketRef.current = null;
      }
      setIsConnected(false);
      return;
    }

    let unmounted = false;
    reconnectAttemptRef.current = 0;

    const connect = () => {
      if (unmounted) return;
      const baseWs = getWsBaseUrl();
      const wsUrl = `${baseWs}/ws/inquiries/${inquiryId}/`;
      // Secure token transport via Sec-WebSocket-Protocol (ADR-001)
      const ws = new WebSocket(wsUrl, ["bearer", token]);
      socketRef.current = ws;

      ws.onopen = () => {
        if (unmounted) {
          ws.close();
          return;
        }
        reconnectAttemptRef.current = 0;
        setIsConnected(true);
        if (pendingMarkReadRef.current) {
          pendingMarkReadRef.current = false;
          ws.send(JSON.stringify({ action: "mark_read" }));
        }
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === "new_message" && data.message) {
            onNewMessageRef.current?.(data.message);
          } else if (data.type === "messages_read") {
            onMessagesReadRef.current?.(data.reader_id);
          } else if (data.type === "user_typing") {
            onTypingRef.current?.({
              userId: data.user_id,
              senderName: data.sender_name,
              isTyping: data.is_typing,
            });
          } else if (data.type === "error" || data.error) {
            onErrorRef.current?.({
              code: data.code,
              detail: data.detail || data.error || "Message blocked by policy.",
            });
          }
        } catch {
          // Silently skip malformed socket frames
        }
      };

      ws.onclose = (event) => {
        if (socketRef.current === ws) {
          socketRef.current = null;
        }
        setIsConnected(false);

        // Do not reconnect if unmounted, clean close, or explicit auth/permission rejection
        const nonRetryable = event.code === 1000 || event.code === 4001 || event.code === 4003;
        if (unmounted || nonRetryable) return;

        if (reconnectAttemptRef.current < MAX_RECONNECT_ATTEMPTS) {
          const delay = Math.min(
            BASE_RECONNECT_MS * 2 ** reconnectAttemptRef.current,
            MAX_RECONNECT_MS,
          );
          reconnectAttemptRef.current += 1;
          reconnectTimerRef.current = setTimeout(connect, delay);
        }
      };

      ws.onerror = () => {
        setIsConnected(false);
      };
    };

    connect();

    return () => {
      unmounted = true;
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (socketRef.current) {
        socketRef.current.close(1000, "Component cleanup");
        socketRef.current = null;
      }
      setIsConnected(false);
    };
  }, [inquiryId, token]);

  const sendMessage = useCallback((body: string, attachmentUrl: string = "") => {
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(
        JSON.stringify({
          action: "send_message",
          body,
          attachment_url: attachmentUrl,
        }),
      );
      return true;
    }
    return false;
  }, []);

  const sendTyping = useCallback((isTyping: boolean) => {
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(
        JSON.stringify({
          action: "typing",
          is_typing: isTyping,
        }),
      );
    }
  }, []);

  const markRead = useCallback(() => {
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      pendingMarkReadRef.current = false;
      socketRef.current.send(
        JSON.stringify({
          action: "mark_read",
        }),
      );
      return true;
    }
    pendingMarkReadRef.current = true;
    return false;
  }, []);

  return {
    isConnected,
    sendMessage,
    sendTyping,
    markRead,
  };
}
