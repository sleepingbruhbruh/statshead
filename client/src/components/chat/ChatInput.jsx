import { useState } from 'react';

export default function ChatInput({ onSend, disabled }) {
  const [text, setText] = useState('');
  const submit = (e) => {
    e.preventDefault();
    const t = text.trim();
    if (!t || disabled) return;
    onSend(t);
    setText('');
  };
  return (
    <form onSubmit={submit} className="flex gap-2">
      <textarea
        rows={1}
        name="message"
        aria-label="Message"
        autoComplete="off"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && submit(e)}
        placeholder="Ask about NBA stats, e.g. “Compare Jokić and Embiid”…"
        className="flex-1 resize-none rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-sm transition-colors"
      />
      <button
        disabled={disabled || !text.trim()}
        className="rounded-xl bg-brand-500 px-5 text-sm font-bold text-slate-950 transition-colors hover:bg-brand-400 disabled:cursor-not-allowed disabled:opacity-40"
      >
        Send
      </button>
    </form>
  );
}
