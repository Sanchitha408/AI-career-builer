import { useEffect, useRef, useState } from 'react';
import { Bot, Loader2, Send, Sparkles, Trash2, User } from 'lucide-react';
import { DEMO_MODE } from '../lib/mode.js';
import { DemoBadge } from './ui.jsx';

function RichText({ text }) {
  return (
    <div className="space-y-1">
      {String(text)
        .split('\n')
        .map((line, index) => {
          const parts = line.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
          return (
            <p key={index} className={line.trim() === '' ? 'h-1' : ''}>
              {parts.map((part, partIndex) =>
                part.startsWith('**') && part.endsWith('**') ? (
                  <strong key={partIndex} className="font-semibold text-white">
                    {part.slice(2, -2)}
                  </strong>
                ) : (
                  <span key={partIndex}>{part}</span>
                )
              )}
            </p>
          );
        })}
    </div>
  );
}

export default function ChatBox({
  messages,
  onSend,
  busy,
  suggestions = [],
  onClear,
  placeholder = 'Ask a question…',
  emptyTitle = 'Start a conversation',
  emptyDescription = 'Messages and replies are saved to your account.',
  note,
  disabled = false,
  assistantLabel = 'SkillBridge AI',
}) {
  const [input, setInput] = useState('');
  const scrollRef = useRef(null);

  useEffect(() => {
    const element = scrollRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [messages, busy]);

  const submit = (event) => {
    event.preventDefault();
    const text = input.trim();
    if (!text || busy || disabled) return;
    onSend(text);
    setInput('');
  };

  return (
    <div className="card flex h-[620px] flex-col overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-slate-800 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500/15 ring-1 ring-indigo-500/25">
            <Bot className="h-4 w-4 text-indigo-300" />
          </span>
          <div>
            <p className="text-xs font-semibold text-white">{assistantLabel}</p>
            <p className="text-[10px] text-slate-500">
              {DEMO_MODE ? 'Context-aware · demo fallback available' : 'Context-aware · live provider'
              }
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {DEMO_MODE && messages.some((message) => message.demo) && <DemoBadge />}
          {onClear && messages.length > 0 && (
            <button
              type="button"
              onClick={onClear}
              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-800 hover:text-rose-300"
              title="Clear conversation"
              aria-label="Clear conversation"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {messages.length === 0 && !busy && (
          <div className="flex h-full flex-col items-center justify-center px-4 text-center">
            <span className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/10 ring-1 ring-indigo-500/20">
              <Sparkles className="h-5 w-5 text-indigo-300" />
            </span>
            <p className="text-sm font-semibold text-slate-200">{emptyTitle}</p>
            <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-500">{emptyDescription}</p>
          </div>
        )}

        {messages.map((message, index) => {
          const isUser = message.role === 'user';
          return (
            <div key={message.id || `msg-${index}`} className={`flex gap-2.5 ${isUser ? 'justify-end' : ''}`}>
              {!isUser && (
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-500/15">
                  <Bot className="h-3.5 w-3.5 text-indigo-300" />
                </span>
              )}
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                  isUser
                    ? 'rounded-br-md bg-indigo-500 text-white'
                    : 'rounded-bl-md border border-slate-800 bg-slate-950/60 text-slate-300'
                }`}
              >
                {isUser ? <p className="whitespace-pre-wrap">{message.content}</p> : <RichText text={message.content} />}
                {!isUser && DEMO_MODE && message.demo && (
                  <span className="mt-2 inline-block rounded bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-amber-300/80">
                    Demo response
                  </span>
                )}
              </div>
              {isUser && (
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-800">
                  <User className="h-3.5 w-3.5 text-slate-400" />
                </span>
              )}
            </div>
          );
        })}

        {busy && (
          <div className="flex gap-2.5">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-500/15">
              <Bot className="h-3.5 w-3.5 text-indigo-300" />
            </span>
            <div className="flex items-center gap-2 rounded-2xl rounded-bl-md border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 text-xs text-slate-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Thinking…
            </div>
          </div>
        )}
      </div>

      {suggestions.length > 0 && messages.length === 0 && (
        <div className="flex flex-wrap gap-1.5 border-t border-slate-800 px-4 py-2.5">
          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              className="chip text-[10px] hover:border-indigo-400/50 hover:text-indigo-200"
              onClick={() => onSend(suggestion)}
              disabled={busy || disabled}
            >
              {suggestion}
            </button>
          ))}
        </div>
      )}

      <form onSubmit={submit} className="border-t border-slate-800 p-3">
        <div className="flex items-end gap-2">
          <textarea
            className="textarea min-h-[44px] max-h-32 flex-1 resize-none py-2.5 text-xs"
            rows={1}
            placeholder={placeholder}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                submit(event);
              }
            }}
            disabled={busy || disabled}
          />
          <button type="submit" className="btn btn-primary h-[44px] w-[44px] shrink-0 p-0" disabled={busy || disabled || !input.trim()}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            <span className="sr-only">Send message</span>
          </button>
        </div>
        {note && <p className="mt-1.5 text-[10px] leading-relaxed text-slate-600">{note}</p>}
      </form>
    </div>
  );
}
