import { NavLink, useNavigate } from 'react-router-dom';

export default function ConversationList({ conversations, onDelete }) {
  const navigate = useNavigate();
  return (
    <aside className="hidden w-64 shrink-0 flex-col border-r border-white/[0.08] bg-slate-900/50 md:flex">
      <div className="p-3">
        <button
          onClick={() => navigate('/chat')}
          className="w-full rounded-lg border border-white/10 px-3 py-2 text-sm hover:bg-slate-800"
        >
          + New chat
        </button>
      </div>
      <ul className="flex-1 space-y-1 overflow-y-auto px-2 pb-3">
        {conversations.map((c) => (
          <li key={c.id} className="group flex items-center">
            <NavLink
              to={`/chat/${c.id}`}
              className={({ isActive }) =>
                `flex-1 truncate rounded-md px-3 py-2 text-sm ${
                  isActive ? 'bg-slate-800 text-white' : 'text-slate-400 hover:bg-slate-800/60'
                }`
              }
            >
              {c.title || 'Untitled'}
            </NavLink>
            <button
              onClick={() => onDelete(c.id)}
              className="px-2 text-slate-500 opacity-0 hover:text-red-400 group-hover:opacity-100"
              title="Delete conversation"
            >
              ×
            </button>
          </li>
        ))}
        {conversations.length === 0 && <li className="px-3 py-2 text-xs text-slate-500">No conversations yet</li>}
      </ul>
    </aside>
  );
}
