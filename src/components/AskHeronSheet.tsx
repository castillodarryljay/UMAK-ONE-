import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ExternalLink,
  Send,
  Sparkles,
  Trash2,
  WifiOff,
} from 'lucide-react';
import { COPY, type Language } from '../data/i18n';
import { BottomSheet } from './BottomSheet';
import { HeronBadgeSvg } from './ServiceIcon';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

interface AskHeronSheetProps {
  open: boolean;
  onClose: () => void;
  isOnline: boolean;
  language: Language;
}

/**
 * Safely renders plain text with Markdown links [Label](https://...) and bold **text**
 * as native React elements (no raw HTML injection).
 */
function renderSafeHeronMessage(text: string): React.ReactNode {
  const lines = text.split('\n');
  const tokenRegex =
    /(\[[^\]]+\]\(https?:\/\/[^\s)]+\)|\*\*[^*]+\*\*|`[^`]+`|https?:\/\/[^\s)]+)/g;

  const renderTokens = (content: string) => {
    const parts = content.split(tokenRegex);
    return parts.map((part, idx) => {
      const mdLink = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
      if (mdLink) {
        return (
          <a
            key={idx}
            href={mdLink[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] dark:text-[#FACC15] underline decoration-current/40 underline-offset-2 hover:opacity-80"
          >
            <span>{mdLink[1]}</span>
            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
          </a>
        );
      }
      const bold = part.match(/^\*\*([^*]+)\*\*$/);
      if (bold) {
        return (
          <strong key={idx} className="font-semibold">
            {bold[1]}
          </strong>
        );
      }
      const code = part.match(/^`([^`]+)`$/);
      if (code) {
        return (
          <span
            key={idx}
            className="rounded-md bg-slate-200/80 dark:bg-white/15 px-1.5 py-0.5 font-mono text-[12px] text-slate-900 dark:text-[#FEF08A]"
          >
            {code[1]}
          </span>
        );
      }
      if (/^https?:\/\/[^\s)]+$/.test(part)) {
        return (
          <a
            key={idx}
            href={part}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] dark:text-[#FACC15] underline break-all"
          >
            <span>{part}</span>
            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
          </a>
        );
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
  };

  return lines.map((rawLine, lineIdx) => {
    const trimmed = rawLine.trim();
    if (!trimmed) return null;
    const bulletMatch = trimmed.match(/^[*•-]\s+(.*)$/);
    if (bulletMatch) {
      return (
        <div key={lineIdx} className={`flex items-start gap-2 ${lineIdx > 0 ? 'mt-1.5' : ''}`}>
          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1D4ED8] dark:bg-[#FACC15]" aria-hidden="true" />
          <div className="min-w-0 flex-1">{renderTokens(bulletMatch[1])}</div>
        </div>
      );
    }
    return (
      <p key={lineIdx} className={lineIdx > 0 ? 'mt-2' : ''}>
        {renderTokens(trimmed)}
      </p>
    );
  });
}

export const AskHeronSheet: React.FC<AskHeronSheetProps> = ({
  open,
  onClose,
  isOnline,
  language,
}) => {
  const t = COPY[language].heron;
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isStreaming]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const sendMessage = async (rawText: string) => {
    const prompt = rawText.trim();
    if (!prompt || isStreaming || !isOnline) return;

    setErrorText(null);
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: prompt,
    };
    const assistantId = `a-${Date.now() + 1}`;
    const nextHistory = [...messages, userMsg];

    setMessages([...nextHistory, { id: assistantId, role: 'assistant', content: '' }]);
    setInput('');
    setIsStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch('/api/heron', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({ role: m.role, content: m.content })),
          language,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errBody = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || `Request failed (${response.status})`);
      }

      if (!response.body) {
        throw new Error('Streaming response body was empty.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';

        for (const evt of events) {
          const line = evt.trim();
          if (!line.startsWith('data:')) continue;
          const payloadStr = line.slice(5).trim();
          if (!payloadStr) continue;
          try {
            const payload = JSON.parse(payloadStr) as {
              delta?: string;
              done?: boolean;
              error?: string;
            };
            if (payload.error) {
              throw new Error(payload.error);
            }
            if (payload.delta) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? { ...m, content: m.content + payload.delta } : m
                )
              );
            }
          } catch (parseErr) {
            if (parseErr instanceof Error && parseErr.message !== 'Unexpected end of JSON input') {
              throw parseErr;
            }
          }
        }
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        const msg =
          err instanceof Error
            ? err.message
            : 'Unable to reach Heron right now. Please try again.';
        setErrorText(msg);
        setMessages((prev) => prev.filter((m) => m.id !== assistantId || m.content.length > 0));
      }
    } finally {
      setIsStreaming(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={t.title}
      subtitle={`${t.subtitle} · Grounded in UMak One data`}
      maxWidthClass="md:max-w-2xl"
      footer={
        isOnline ? (
          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <label htmlFor="heron-chat-input" className="sr-only">
              Ask Heron a UMak question
            </label>
            <input
              id="heron-chat-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={isStreaming}
              placeholder={t.placeholder}
              className="flex-1 min-h-[48px] rounded-2xl bg-slate-100 dark:bg-white/10 px-4 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8] dark:focus:ring-[#FACC15]"
            />
            <button
              type="submit"
              disabled={isStreaming || !input.trim()}
              aria-label="Send question to Heron"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#1D4ED8] text-white shadow-md hover:bg-[#1E40AF] disabled:opacity-45 active:scale-[0.95] transition cursor-pointer"
            >
              <Send className="h-4.5 w-4.5" aria-hidden="true" />
            </button>
          </form>
        ) : null
      }
    >
      {!isOnline ? (
        <div className="py-10 text-center space-y-3">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 dark:bg-amber-400/20 text-amber-800 dark:text-[#FACC15]">
            <WifiOff className="h-7 w-7" aria-hidden="true" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {t.offlineTitle}
          </h3>
          <p className="mx-auto max-w-sm text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {t.offlineBody}
          </p>
        </div>
      ) : (
        <div ref={scrollRef} className="space-y-4 min-h-[280px] max-h-[52dvh] overflow-y-auto pr-1">
          {messages.length === 0 ? (
            <div className="space-y-4 py-2">
              <div className="flex items-start gap-3 rounded-2xl bg-blue-50/75 dark:bg-blue-500/10 border border-blue-200/70 dark:border-blue-400/20 p-4">
                <HeronBadgeSvg className="h-10 w-10 shrink-0 rounded-xl" />
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    Aim High, Heron!
                  </p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Ask me about UMak student portals, OLEA login steps, Scan to Pay hours, campus offices, colleges, or downloadable forms.
                  </p>
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                  Try asking:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {t.suggested.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                      className="flex min-h-[44px] items-center gap-2 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 px-3.5 py-2.5 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#1D4ED8] hover:text-[#1D4ED8] dark:hover:border-[#FACC15] dark:hover:text-[#FACC15] active:scale-[0.98] transition cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#1D4ED8] dark:text-[#FACC15]" aria-hidden="true" />
                      <span>{prompt}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    abortRef.current?.abort();
                    setMessages([]);
                    setErrorText(null);
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/10 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear chat
                </button>
              </div>
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-[#1D4ED8] text-white rounded-br-md'
                        : 'bg-slate-100 dark:bg-white/10 text-slate-800 dark:text-slate-100 rounded-bl-md'
                    }`}
                  >
                    {msg.role === 'assistant' ? (
                      msg.content ? (
                        renderSafeHeronMessage(msg.content)
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-300">
                          Thinking...
                        </span>
                      )
                    ) : (
                      msg.content
                    )}
                  </div>
                </div>
              ))}
            </>
          )}

          {errorText && (
            <div className="flex items-start gap-2.5 rounded-2xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-400/30 p-3.5 text-xs text-rose-800 dark:text-rose-200">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorText}</span>
            </div>
          )}
        </div>
      )}
    </BottomSheet>
  );
};
