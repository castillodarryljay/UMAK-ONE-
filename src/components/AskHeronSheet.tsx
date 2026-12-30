import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowSquareOut,
  Check,
  Copy,
  DownloadSimple,
  PaperPlaneRight,
  Sparkle,
  Trash,
  WifiSlash,
} from '@phosphor-icons/react';
import { COPY, type Language } from '../data/i18n';
import { getAskHeronMoodPose } from '../data/mascot';
import type { NewsItem } from '../data/news';
import {
  answerWithHeronBrain,
  type HeronStudentContext,
} from '../lib/heronBrain';
import {
  splitHeronRevealUnits,
  tokenizeHeronInline,
} from '../lib/heronMessageParser';
import type { AcademicData } from '../lib/academics';
import type { UmakWeatherPayload } from '../lib/umakWeather';
import { BottomSheet } from './BottomSheet';
import { HeronAvatar, HeronMascot } from './HeronMascot';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  followUps?: string[];
}

interface AskHeronSheetProps {
  open: boolean;
  onClose: () => void;
  isOnline: boolean;
  language: Language;
  newsItems?: NewsItem[];
  weather?: UmakWeatherPayload | null;
  academicData?: AcademicData | null;
  studentContext?: HeronStudentContext;
  initialPrompt?: string | null;
  onInitialPromptConsumed?: () => void;
}

/**
 * Safely renders plain text with Markdown links, bold, italic, inline code, and
 * bullet lists as native React elements (no raw HTML injection).
 * Every link renders as a clean, compact, clickable button automatically routed
 * to the user's logged-in UMak One Google account when applicable.
 */
function renderSafeHeronMessage(
  text: string,
  signedInGoogleEmail?: string | null
): React.ReactNode {
  const lines = text.split('\n');

  const renderTokens = (content: string) => {
    const tokens = tokenizeHeronInline(content, signedInGoogleEmail);
    return tokens.map((token, idx) => {
      if (token.type === 'link') {
        return (
          <a
            key={idx}
            href={token.href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 max-w-full align-middle rounded-xl px-2.5 py-1 my-0.5 text-xs font-semibold leading-snug bg-[#1D4ED8]/10 text-[#1D4ED8] border border-[#1D4ED8]/25 hover:bg-[#1D4ED8] hover:text-white dark:bg-[#FACC15]/14 dark:text-[#FACC15] dark:border-[#FACC15]/30 dark:hover:bg-[#FACC15] dark:hover:text-[#0B1F4B] active:scale-[0.98] transition-colors shadow-[0_1px_2px_rgba(11,31,75,0.06)] break-words"
          >
            {token.isDownload ? (
              <DownloadSimple className="h-3.5 w-3.5 shrink-0" weight="bold" aria-hidden="true" />
            ) : (
              <ArrowSquareOut className="h-3.5 w-3.5 shrink-0" weight="bold" aria-hidden="true" />
            )}
            <span className="text-left break-words">{token.label}</span>
          </a>
        );
      }
      if (token.type === 'bold') {
        return (
          <strong key={idx} className="font-semibold">
            {token.value}
          </strong>
        );
      }
      if (token.type === 'italic') {
        return (
          <em key={idx} className="italic opacity-90">
            {token.value}
          </em>
        );
      }
      if (token.type === 'code') {
        return (
          <span
            key={idx}
            className="rounded-md bg-slate-200/80 dark:bg-white/15 px-1.5 py-0.5 font-mono text-[12px] text-slate-900 dark:text-[#FEF08A] break-all"
          >
            {token.value}
          </span>
        );
      }
      return <React.Fragment key={idx}>{token.value}</React.Fragment>;
    });
  };

  return lines.map((rawLine, lineIdx) => {
    const trimmed = rawLine.trim();
    if (!trimmed) return null;
    const bulletMatch = trimmed.match(/^[*•-]\s+(.*)$/);
    if (bulletMatch) {
      return (
        <div key={lineIdx} className={`flex items-start gap-2 ${lineIdx > 0 ? 'mt-2' : ''}`}>
          <span
            className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1D4ED8] dark:bg-[#FACC15]"
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">
            {renderTokens(bulletMatch[1])}
          </div>
        </div>
      );
    }
    return (
      <p key={lineIdx} className={`break-words [overflow-wrap:anywhere] ${lineIdx > 0 ? 'mt-2' : ''}`}>
        {renderTokens(trimmed)}
      </p>
    );
  });
}

const HeronChatBubble = React.memo<{
  msg: ChatMessage;
  signedInGoogleEmail?: string | null;
  isStreamingThis?: boolean;
}>(({ msg, signedInGoogleEmail, isStreamingThis }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!msg.content) return;
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard restrictions
    }
  };

  return (
    <div className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[92%] min-w-0 overflow-hidden rounded-2xl px-4 py-3 text-sm leading-relaxed break-words [overflow-wrap:anywhere] ${
          msg.role === 'user'
            ? 'bg-[#1D4ED8] text-white rounded-br-md'
            : 'bg-slate-100 dark:bg-white/10 text-slate-800 dark:text-slate-100 rounded-bl-md'
        }`}
      >
        {msg.role === 'assistant' ? (
          msg.content ? (
            <>
              <div>{renderSafeHeronMessage(msg.content, signedInGoogleEmail)}</div>
              {!isStreamingThis && (
                <div className="mt-2.5 pt-2 border-t border-slate-200/80 dark:border-white/10 flex justify-end">
                  <button
                    type="button"
                    onClick={() => void handleCopy()}
                    aria-label="Copy Heron reply"
                    className="inline-flex min-h-[30px] items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white transition cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" weight="bold" aria-hidden="true" />
                        <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" weight="duotone" aria-hidden="true" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </>
          ) : (
            <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-200">
              <HeronAvatar pose="thinking" size="xs" />
              <span>Heron is thinking...</span>
            </span>
          )
        ) : (
          msg.content
        )}
      </div>
    </div>
  );
});
HeronChatBubble.displayName = 'HeronChatBubble';

export const AskHeronSheet: React.FC<AskHeronSheetProps> = ({
  open,
  onClose,
  isOnline,
  language,
  newsItems,
  weather,
  academicData,
  studentContext,
  initialPrompt,
  onInitialPromptConsumed,
}) => {
  const t = COPY[language].heron;
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [streamingId, setStreamingId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | null>(null);
  const pendingFinalRef = useRef<{
    id: string;
    content: string;
    followUps: string[];
  } | null>(null);

  const isStreaming = streamingId !== null;
  const signedInGoogleEmail = studentContext?.signedInGoogleEmail ?? null;

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isStreaming]);

  const stopStreamingTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  // If the sheet is closed mid-stream, flush the full response cleanly so it isn't cut off on reopen
  useEffect(() => {
    if (!open && pendingFinalRef.current) {
      stopStreamingTimer();
      const pending = pendingFinalRef.current;
      pendingFinalRef.current = null;
      setMessages((prev) =>
        prev.map((m) =>
          m.id === pending.id
            ? { ...m, content: pending.content, followUps: pending.followUps }
            : m
        )
      );
      setStreamingId(null);
    }
  }, [open]);

  useEffect(() => {
    return () => {
      stopStreamingTimer();
    };
  }, []);

  const sendMessage = (rawText: string) => {
    const prompt = rawText.trim();
    if (!prompt || isStreaming) return;

    stopStreamingTimer();

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: prompt,
    };
    const assistantId = `a-${Date.now() + 1}`;
    const priorHistory = messages.map((m) => ({ role: m.role, content: m.content }));

    // Answer locally via the trained UMak Heron brain — zero external API calls, works 100% offline
    const reply = answerWithHeronBrain(prompt, priorHistory, language, new Date(), {
      newsItems,
      weather,
      academicData,
      student: studentContext,
    });

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    setInput('');

    if (prefersReducedMotion) {
      setMessages((prev) => [
        ...prev,
        userMsg,
        {
          id: assistantId,
          role: 'assistant',
          content: reply.text,
          followUps: reply.followUps,
        },
      ]);
      return;
    }

    // Fast 5-step reveal (~160ms total) keeping Markdown links atomic so raw brackets never flicker
    const tokens = splitHeronRevealUnits(reply.text);
    pendingFinalRef.current = {
      id: assistantId,
      content: reply.text,
      followUps: reply.followUps,
    };
    setMessages((prev) => [
      ...prev,
      userMsg,
      { id: assistantId, role: 'assistant', content: '' },
    ]);
    setStreamingId(assistantId);

    let cursor = 0;
    const chunkSize = Math.max(8, Math.ceil(tokens.length / 5));

    timerRef.current = window.setInterval(() => {
      cursor = Math.min(tokens.length, cursor + chunkSize);
      const partial = tokens.slice(0, cursor).join('');
      const finished = cursor >= tokens.length;

      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                content: partial,
                followUps: finished ? reply.followUps : undefined,
              }
            : m
        )
      );

      if (finished) {
        stopStreamingTimer();
        pendingFinalRef.current = null;
        setStreamingId(null);
      }
    }, 32);
  };

  // Auto-send prefilled prompt (e.g., from Smart Fallback "Ask Heron to draft follow-up email")
  const sendMessageRef = useRef(sendMessage);
  sendMessageRef.current = sendMessage;
  useEffect(() => {
    if (!open || !initialPrompt || !initialPrompt.trim()) return;
    const promptToSend = initialPrompt.trim();
    onInitialPromptConsumed?.();
    const timer = window.setTimeout(() => {
      sendMessageRef.current(promptToSend);
    }, 80);
    return () => window.clearTimeout(timer);
  }, [open, initialPrompt, onInitialPromptConsumed]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const latestAssistantMsg = [...messages]
    .reverse()
    .find((m) => m.role === 'assistant' && m.followUps && m.followUps.length > 0);

  const latestAnyAssistantMsg = [...messages]
    .reverse()
    .find((m) => m.role === 'assistant' && m.content.trim().length > 0);

  const currentHeronPose = getAskHeronMoodPose({
    isStreaming,
    messageCount: messages.length,
    lastText: latestAnyAssistantMsg?.content,
  });

  const enrolledCourses = academicData?.courses ?? [];
  const suggestedPrompts = React.useMemo(() => {
    if (enrolledCourses.length === 0) {
      return [...t.suggested];
    }
    const sampleCode = enrolledCourses[0].code;
    if (language === 'fil') {
      return [
        'Ipakita lahat ng enrolled subjects ko',
        'Schedule ko ngayon at mga free gaps',
        `Sino prof at saan room ng ${sampleCode}?`,
        'Check ang deadlines, attendance at GWA ko',
        'Ano ang weather sa UMak at class alerts?',
        'Show all downloadable UMak forms',
      ];
    }
    return [
      'Show all my enrolled subjects',
      'My schedule today & free gaps',
      `Who teaches ${sampleCode} and what room?`,
      'Check my deadlines, attendance & GWA',
      'UMak weather & class alerts today',
      'Show all downloadable UMak forms',
    ];
  }, [enrolledCourses, language, t.suggested]);

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={t.title}
      subtitle={t.subtitle}
      maxWidthClass="md:max-w-2xl"
      footer={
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
            <PaperPlaneRight className="h-5 w-5" weight="fill" aria-hidden="true" />
          </button>
        </form>
      }
    >
      {!isOnline && (
        <div className="mb-3 flex items-center gap-2 rounded-2xl bg-emerald-50 dark:bg-emerald-500/12 border border-emerald-200 dark:border-emerald-400/25 px-3.5 py-2 text-xs font-medium text-emerald-800 dark:text-emerald-300">
          <WifiSlash className="h-3.5 w-3.5 shrink-0" weight="bold" aria-hidden="true" />
          <span>Offline mode active — Heron&apos;s trained UMak knowledge base still works!</span>
        </div>
      )}
      {messages.length > 0 && (
        <div className="mb-3 flex items-center justify-between gap-2 pb-2 border-b border-slate-200/70 dark:border-white/10">
          <div className="inline-flex items-center gap-2 rounded-full bg-blue-50/90 dark:bg-blue-500/15 border border-blue-200/70 dark:border-blue-400/20 p-1 pr-3">
            <HeronAvatar pose={currentHeronPose} size="xs" />
            <span className="text-[11px] font-semibold text-[#1D4ED8] dark:text-[#FEF08A]">
              {isStreaming ? 'Heron is thinking...' : 'Heron is ready to help'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              stopStreamingTimer();
              pendingFinalRef.current = null;
              setStreamingId(null);
              setMessages([]);
            }}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/10 cursor-pointer"
          >
            <Trash className="h-3.5 w-3.5" weight="duotone" aria-hidden="true" />
            Clear chat
          </button>
        </div>
      )}
      <div
        ref={scrollRef}
        className="space-y-4 min-h-[260px] max-h-[50dvh] overflow-y-auto overscroll-contain pr-1"
      >
        {messages.length === 0 ? (
          <div className="space-y-4 py-1">
            <div className="flex items-center gap-3.5 rounded-2xl bg-blue-50/80 dark:bg-blue-500/12 border border-blue-200/70 dark:border-blue-400/20 p-4">
              <HeronMascot
                pose="wave-hello"
                eager
                className="h-24 w-20 sm:h-28 sm:w-24 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  Aim High, Heron!
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {language === 'fil'
                    ? 'Naka-train ako sa lahat ng 22 colleges/programs ng UMak, enrolled subjects mo (prof, room, free gaps, attendance, deadlines, GWA), room finder, 35 downloadable forms, email drafts, at live weather/news — mabilis kahit offline.'
                    : 'Ask me about your enrolled subjects (prof, room, free gaps, attendance, deadlines, GWA), all 22 UMak colleges & programs, room/building finder, 35 downloadable forms, letter drafts, and live campus weather & news — instant and offline-capable.'}
                </p>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                {language === 'fil' ? 'Subukang itanong o i-request:' : 'Try asking or requesting:'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {suggestedPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendMessage(prompt)}
                    className="flex min-h-[44px] items-center gap-2 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 px-3.5 py-2.5 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#1D4ED8] hover:text-[#1D4ED8] dark:hover:border-[#FACC15] dark:hover:text-[#FACC15] active:scale-[0.98] transition cursor-pointer"
                  >
                    <Sparkle className="h-4 w-4 shrink-0 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
                    <span>{prompt}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg) => (
              <HeronChatBubble
                key={msg.id}
                msg={msg}
                signedInGoogleEmail={signedInGoogleEmail}
                isStreamingThis={streamingId === msg.id}
              />
            ))}

            {/* Quick Contextual Follow-up Prompts */}
            {!isStreaming && latestAssistantMsg?.followUps && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {latestAssistantMsg.followUps.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => sendMessage(chip)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200/90 dark:border-white/12 bg-white dark:bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#1D4ED8] hover:text-[#1D4ED8] dark:hover:border-[#FACC15] dark:hover:text-[#FACC15] active:scale-[0.97] transition cursor-pointer"
                  >
                    <Sparkle className="h-3.5 w-3.5 shrink-0 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
                    <span>{chip}</span>
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </BottomSheet>
  );
};
