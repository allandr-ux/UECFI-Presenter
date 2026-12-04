import React from "react";
import { ChevronDown, ChevronUp, MessageSquare, Send, X } from "lucide-react";
import type { OperatorChatMessage, RemoteConnectionInfo } from "../../../shared/types";
import { cn } from "../../utils/cn";

interface OperatorChatDrawerProps {
  chatOpen: boolean;
  chatMinimized: boolean;
  setChatMinimized: React.Dispatch<React.SetStateAction<boolean>>;
  setChatOpen: React.Dispatch<React.SetStateAction<boolean>>;
  remoteInfo: RemoteConnectionInfo | null;
  chatMessages: OperatorChatMessage[];
  unreadChatCount: number;
  chatScrollRef: React.RefObject<HTMLDivElement | null>;
  chatDraft: string;
  setChatDraft: React.Dispatch<React.SetStateAction<string>>;
}

export const OperatorChatDrawer: React.FC<OperatorChatDrawerProps> = ({
  chatOpen,
  chatMinimized,
  setChatMinimized,
  setChatOpen,
  remoteInfo,
  chatMessages,
  unreadChatCount,
  chatScrollRef,
  chatDraft,
  setChatDraft
}) => {
  if (!chatOpen) return null;
  return (
        <div
          className={cn(
            'fixed right-4 bottom-0 z-50 flex flex-col overflow-hidden rounded-t-xl border border-b-0 border-subtle bg-panel shadow-2xl transition-all',
            chatMinimized ? 'w-[280px]' : 'w-[340px]'
          )}
        >
          {/* Facebook-style clickable header: click to minimize/expand */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => setChatMinimized((m) => !m)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setChatMinimized((m) => !m);
              }
            }}
            className="flex cursor-pointer items-center justify-between border-b border-subtle bg-panel-elevated px-3.5 py-2.5 select-none hover:bg-hover/50"
          >
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  'h-2 w-2 rounded-full',
                  (remoteInfo?.connectedClients ?? 0) > 0 ? 'bg-emerald-400' : 'bg-slate-500'
                )}
              />
              <MessageSquare size={15} className="text-blue-400" />
              <span className="text-[0.82rem] font-bold text-text-primary">Tablet Chat</span>
              {unreadChatCount > 0 && (
                <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-blue-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                  {unreadChatCount}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setChatMinimized((m) => !m)}
                className="rounded-md border-0 bg-transparent p-1 text-text-secondary transition-colors hover:bg-hover hover:text-text-primary"
                title={chatMinimized ? 'Expand chat' : 'Minimize chat'}
                aria-label={chatMinimized ? 'Expand chat' : 'Minimize chat'}
              >
                <ChevronDown
                  size={15}
                  className={cn('transition-transform', chatMinimized && 'rotate-180')}
                />
              </button>
              <button
                type="button"
                onClick={() => {
                  setChatOpen(false);
                  setChatMinimized(false);
                }}
                className="rounded-md border-0 bg-transparent p-1 text-text-secondary transition-colors hover:bg-hover hover:text-text-primary"
                title="Close chat"
                aria-label="Close chat"
              >
                <X size={15} />
              </button>
            </div>
          </div>

          {!chatMinimized && (
            <>
              <div
                ref={chatScrollRef}
                className="h-[340px] space-y-2.5 overflow-y-auto p-3.5"
              >
                {chatMessages.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-center text-xs text-text-muted">
                    No messages yet. Send a message to the Android tablet below.
                  </div>
                ) : (
                  chatMessages.map((msg) => {
                    const isDesktop = msg.sender === 'desktop';
                    const timeStr = new Date(msg.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit'
                    });
                    return (
                      <div
                        key={msg.id}
                        className={cn(
                          'flex flex-col',
                          isDesktop ? 'items-end' : 'items-start'
                        )}
                      >
                        <div
                          className={cn(
                            'max-w-[82%] rounded-2xl px-3 py-1.5 text-[0.82rem]',
                            isDesktop
                              ? 'bg-blue-600 text-white'
                              : 'border border-subtle bg-panel-elevated text-text-primary'
                          )}
                        >
                          {!isDesktop && (
                            <div className="mb-0.5 text-[10px] font-semibold text-blue-400">
                              {msg.senderName}
                            </div>
                          )}
                          <div className="whitespace-pre-wrap break-words">{msg.text}</div>
                        </div>
                        <span className="mt-0.5 px-1 text-[10px] text-text-muted">
                          {timeStr}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const trimmed = chatDraft.trim();
                  if (!trimmed) return;
                  window.presenterAPI?.sendChatMessage(trimmed);
                  setChatDraft('');
                }}
                className="flex items-center gap-2 border-t border-subtle bg-panel-elevated p-2.5"
              >
                <input
                  type="text"
                  value={chatDraft}
                  onChange={(e) => setChatDraft(e.target.value)}
                  placeholder="Aa"
                  autoFocus
                  className="flex-1 rounded-full border border-subtle bg-app px-3.5 py-1.5 text-[0.82rem] text-text-primary placeholder:text-text-muted focus:border-blue-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!chatDraft.trim()}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border-0 bg-blue-600 text-white transition-colors hover:bg-blue-500 disabled:opacity-40"
                  title="Send"
                  aria-label="Send"
                >
                  <Send size={14} />
                </button>
              </form>
            </>
          )}
        </div>
  );
};
