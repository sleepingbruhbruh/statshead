import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../services/api.js';
import ConversationList from '../components/chat/ConversationList.jsx';
import MessageBubble from '../components/chat/MessageBubble.jsx';
import ChatInput from '../components/chat/ChatInput.jsx';
import useAuth from '../hooks/useAuth.jsx';

const EXAMPLES = [
  'Tell me about Stephen Curry, with his shot chart.',
  'Compare LeBron James and Nikola Jokic.',
  'Show the Celtics roster and salary breakdown.',
  'Who are the top 10 players in assists this season?',
];

export default function ChatPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [messages, setMessages] = useState([]);
  const [sending, setSending] = useState(false);
  const activeId = useRef(id);
  const bottom = useRef(null);

  const refreshList = useCallback(() => {
    api.listConversations().then(setConversations).catch(() => setConversations([]));
  }, []);

  useEffect(refreshList, [refreshList]);

  // Signing in or out changes whose conversations we see: reload the list and leave the open one.
  const firstUser = useRef(true);
  useEffect(() => {
    if (firstUser.current) { firstUser.current = false; return; }
    refreshList();
    if (activeId.current) navigate('/chat');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Load a conversation when the URL changes (skip if we just created it ourselves).
  useEffect(() => {
    if (!id) { activeId.current = undefined; setMessages([]); return; }
    if (id === activeId.current && messages.length) return;
    activeId.current = id;
    api.getConversation(id)
      .then((c) => setMessages(c.messages || []))
      .catch((e) => setMessages([{ role: 'assistant', content: `⚠ ${e.message}`, error: true }]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => bottom.current?.scrollIntoView({ behavior: 'smooth' }), [messages, sending]);

  const send = async (text) => {
    setMessages((m) => [...m, { role: 'user', content: text }]);
    setSending(true);
    try {
      const res = await api.sendMessage(text, activeId.current);
      setMessages((m) => [...m, res.message]);
      if (res.conversationId !== activeId.current) {
        activeId.current = res.conversationId;
        navigate(`/chat/${res.conversationId}`, { replace: !id });
      }
      refreshList();
    } catch (e) {
      setMessages((m) => [...m, { role: 'assistant', content: `⚠ ${e.message}`, error: true }]);
    } finally {
      setSending(false);
    }
  };

  const remove = async (cid) => {
    await api.deleteConversation(cid).catch(() => {});
    if (cid === activeId.current) navigate('/chat');
    refreshList();
  };

  return (
    <div className="flex h-full">
      <ConversationList conversations={conversations} onDelete={remove} />
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-5xl space-y-4 px-4 py-6">
            {messages.length === 0 && !sending && (
              <div className="py-16 text-center">
                <div className="text-5xl" aria-hidden="true">🏀</div>
                <h1 className="mt-4 text-2xl font-bold">Ask StatsHead anything about the NBA</h1>
                <p className="mt-2 text-sm text-slate-400">
                  Players, teams, comparisons, trends, shot charts, salaries and league leaders, in plain English.
                </p>
                <div className="mt-8 grid gap-2 sm:grid-cols-2">
                  {EXAMPLES.map((ex) => (
                    <button
                      key={ex}
                      onClick={() => send(ex)}
                      className="rounded-xl border border-white/[0.08] bg-slate-900 p-3 text-left text-sm text-slate-300 transition-colors hover:border-brand-500 hover:text-white"
                    >
                      {ex}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m, i) => <MessageBubble key={i} message={m} />)}
            {sending && <p role="status" aria-live="polite" className="motion-safe:animate-pulse text-sm text-slate-400">StatsHead is looking up stats…</p>}
            <div ref={bottom} />
          </div>
        </div>
        <div className="border-t border-white/[0.08] bg-slate-950 p-4">
          <div className="mx-auto max-w-5xl">
            <ChatInput onSend={send} disabled={sending} />
          </div>
        </div>
      </div>
    </div>
  );
}
