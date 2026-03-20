import { formatDistanceToNow } from 'date-fns';
import { ClassificationBadge, ConfidenceBadge } from './StatusBadge';
import { RefreshCw, Inbox, CheckCircle, XCircle } from 'lucide-react';

export default function TicketQueue({ tickets, loading, selectedTicketId, onSelectTicket, onRefresh }) {
  const pending = tickets.filter(t => t.status === 'pending');
  const done = tickets.filter(t => t.status !== 'pending');

  return (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-4 border-b border-slate-200">
        <div>
          <h2 className="text-sm font-semibold text-slate-800">Ticket Queue</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {pending.length} pending · {done.length} done
          </p>
        </div>
        <button
          onClick={onRefresh}
          className="p-1.5 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          title="Refresh"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* Ticket List */}
      <div className="flex-1 overflow-y-auto">
        {loading && tickets.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-40 gap-2">
            <RefreshCw size={18} className="animate-spin text-slate-400" />
            <p className="text-xs text-slate-400">Loading tickets...</p>
          </div>
        ) : tickets.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-40 gap-2 px-4 text-center">
            <Inbox size={24} className="text-slate-300" />
            <p className="text-sm text-slate-400">No tickets yet</p>
            <p className="text-xs text-slate-300">Check back soon</p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {/* Pending tickets first */}
            {pending.map(ticket => (
              <TicketCard
                key={ticket.id}
                ticket={ticket}
                isSelected={ticket.id === selectedTicketId}
                onClick={() => onSelectTicket(ticket.id)}
              />
            ))}
            {/* Completed / rejected tickets below with a subtle separator */}
            {done.length > 0 && pending.length > 0 && (
              <li className="px-4 py-1.5 bg-slate-50">
                <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest">Completed</span>
              </li>
            )}
            {done.map(ticket => (
              <TicketCard
                key={ticket.id}
                ticket={ticket}
                isSelected={ticket.id === selectedTicketId}
                onClick={() => onSelectTicket(ticket.id)}
              />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function TicketCard({ ticket, isSelected, onClick }) {
  const timeAgo = formatDistanceToNow(new Date(ticket.created_at), { addSuffix: true });
  const isDone = ticket.status !== 'pending';
  const isResolved = ticket.status === 'resolved';
  const isRejected = ticket.status === 'rejected';

  return (
    <li
      onClick={onClick}
      className={`px-4 py-3 cursor-pointer transition-colors ${
        isSelected
          ? 'bg-indigo-50 border-l-2 border-indigo-500'
          : isDone
            ? 'hover:bg-slate-50 border-l-2 border-transparent opacity-60'
            : 'hover:bg-slate-50 border-l-2 border-transparent'
      }`}
    >
      <div className="flex items-start justify-between gap-2 mb-1.5">
        <span className="text-xs font-mono font-semibold text-slate-500">{ticket.clickup_ticket_id}</span>
        <span className="text-xs text-slate-400 whitespace-nowrap shrink-0">{timeAgo}</span>
      </div>
      <p className={`text-sm font-medium leading-snug mb-2 line-clamp-2 ${isSelected ? 'text-indigo-900' : 'text-slate-700'}`}>
        {ticket.title}
      </p>
      <div className="flex items-center gap-1.5 flex-wrap">
        {isResolved && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-100 text-emerald-700 border border-emerald-200">
            <CheckCircle size={10} /> Resolved
          </span>
        )}
        {isRejected && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-red-100 text-red-700 border border-red-200">
            <XCircle size={10} /> Rejected
          </span>
        )}
        {!isDone && <ClassificationBadge classification={ticket.classification} />}
        {!isDone && <ConfidenceBadge confidence={ticket.confidence} />}
      </div>
    </li>
  );
}
