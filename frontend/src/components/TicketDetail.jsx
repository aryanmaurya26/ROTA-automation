import { useState } from 'react';
import { ExternalLink, Clock, Loader2, ChevronDown, ChevronUp, CheckCircle, XCircle, Edit3 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

function parseSteps(text) {
  if (!text) return [];
  return text
    .split('\n')
    .map(line => line.replace(/^\d+[\.\)]\s+/, '').replace(/^[•\-]\s*/, '').trim())
    .filter(Boolean);
}
import UserDetailsCard from './UserDetailsCard';
import ScreenshotGallery from './ScreenshotGallery';
import CommentsThread from './CommentsThread';
import AIOutputPanel from './AIOutputPanel';
import ActionableEditor from './ActionableEditor';

function Section({ title, children, defaultOpen = true }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border border-slate-200 rounded-lg overflow-hidden">
      <button
        className="w-full flex items-center justify-between px-3 py-2.5 bg-slate-50 hover:bg-slate-100 transition-colors text-left"
        onClick={() => setOpen(o => !o)}
      >
        <span className="text-xs font-semibold text-slate-600 uppercase tracking-wide">{title}</span>
        {open ? <ChevronUp size={13} className="text-slate-400" /> : <ChevronDown size={13} className="text-slate-400" />}
      </button>
      {open && <div className="px-3 py-3">{children}</div>}
    </div>
  );
}

function ResolutionBanner({ status, resolution }) {
  const isResolved = status === 'resolved';

  if (status === 'rejected') {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 overflow-hidden">
        <div className="px-3 py-2.5 flex items-center gap-2 border-b border-red-200">
          <XCircle size={14} className="text-red-500 shrink-0" />
          <span className="text-xs font-semibold text-red-700">Ticket Rejected</span>
          {resolution?.resolved_at && (
            <span className="ml-auto text-xs text-red-400">
              {formatDistanceToNow(new Date(resolution.resolved_at), { addSuffix: true })}
            </span>
          )}
        </div>
        <p className="px-3 py-2.5 text-xs text-red-600">
          This ticket was reviewed and rejected — it requires manual investigation.
        </p>
      </div>
    );
  }

  if (isResolved) {
    const decisionLabel = resolution?.was_edited ? 'Edited & Approved' : 'Approved';
    return (
      <div className="rounded-lg border border-emerald-200 bg-emerald-50 overflow-hidden">
        <div className="px-3 py-2.5 flex items-center gap-2 border-b border-emerald-200">
          <CheckCircle size={14} className="text-emerald-600 shrink-0" />
          <span className="text-xs font-semibold text-emerald-700">
            Resolved — {decisionLabel}
          </span>
          {resolution?.was_edited && (
            <span className="inline-flex items-center gap-1 text-[11px] bg-amber-100 text-amber-700 border border-amber-200 px-1.5 py-0.5 rounded font-medium">
              <Edit3 size={9} /> Edited
            </span>
          )}
          {resolution?.resolved_at && (
            <span className="ml-auto text-xs text-emerald-500">
              {formatDistanceToNow(new Date(resolution.resolved_at), { addSuffix: true })}
            </span>
          )}
        </div>
        {resolution?.final_actionable && (
          <ul className="px-3 py-2.5 space-y-1.5">
            {parseSteps(resolution.final_actionable).map((step, i) => (
              <li key={i} className="flex items-start gap-2 text-xs text-emerald-800">
                <span className="mt-0.5 w-4 h-4 rounded-full bg-emerald-200 text-emerald-700 text-[10px] font-bold flex items-center justify-center shrink-0">
                  {i + 1}
                </span>
                <span className="leading-snug">{step}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  return null;
}

export default function TicketDetail({ detail, loading, onActionTaken, onReanalyze, reanalyzing }) {
  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="flex flex-col items-center gap-3">
          <Loader2 size={22} className="animate-spin text-indigo-400" />
          <p className="text-sm text-slate-400">Loading ticket...</p>
        </div>
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center px-8">
          <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-3">
            <Clock size={20} className="text-slate-400" />
          </div>
          <p className="text-sm font-medium text-slate-500">Select a ticket</p>
          <p className="text-xs text-slate-400 mt-1">Choose a ticket from the queue to review</p>
        </div>
      </div>
    );
  }

  const timeAgo = formatDistanceToNow(new Date(detail.created_at), { addSuffix: true });
  const isPending = detail.status === 'pending';
  const aiReady = detail.ai_output?.status === 'completed';

  const statusHeaderStyle = {
    resolved: 'border-b-2 border-emerald-400',
    rejected: 'border-b-2 border-red-400',
  }[detail.status] || '';

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Ticket Header */}
      <div className={`px-5 py-4 border-b border-slate-200 bg-white shrink-0 ${statusHeaderStyle}`}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-mono font-semibold text-indigo-600 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded">
                {detail.clickup_ticket_id}
              </span>
              <span className="text-xs text-slate-400">{timeAgo}</span>
              {!isPending && (
                <span className={`text-xs font-semibold px-2 py-0.5 rounded capitalize ${
                  detail.status === 'resolved'
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-red-100 text-red-700'
                }`}>
                  {detail.status}
                </span>
              )}
            </div>
            <h1 className="text-base font-semibold text-slate-800 leading-snug">{detail.title}</h1>
          </div>
          <a
            href={`https://app.clickup.com/t/${detail.clickup_ticket_id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 text-xs text-indigo-500 hover:text-indigo-700 hover:underline shrink-0 mt-0.5"
          >
            ClickUp <ExternalLink size={11} />
          </a>
        </div>
        {detail.description && (
          <p className="text-xs text-slate-600 leading-relaxed mt-2 line-clamp-3">{detail.description}</p>
        )}
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3 bg-slate-50">

        {/* Resolution banner for completed tickets */}
        {!isPending && (
          <ResolutionBanner status={detail.status} resolution={detail.resolution} />
        )}

        {/* User Details */}
        <Section title="User Details">
          <UserDetailsCard context={detail.context} />
        </Section>

        {/* Screenshots */}
        <Section title="Screenshots" defaultOpen={true}>
          <ScreenshotGallery screenshots={detail.context?.screenshots} />
        </Section>

        {/* Comments */}
        <Section title={`Comments (${detail.context?.comments?.length || 0})`}>
          <CommentsThread comments={detail.context?.comments} />
        </Section>

        {/* AI Analysis */}
        <Section title="AI Analysis">
          <AIOutputPanel
            aiOutput={detail.ai_output}
            onReanalyze={isPending ? onReanalyze : null}
            reanalyzing={reanalyzing}
          />
        </Section>

        {/* Actionable Editor — only for pending tickets with completed AI */}
        {isPending && aiReady && (
          <div>
            <ActionableEditor
              ticket={detail}
              aiOutput={detail.ai_output}
              onActionTaken={onActionTaken}
            />
          </div>
        )}

      </div>
    </div>
  );
}
