import { useState, useEffect } from 'react';
import { CheckCircle, Edit3, XCircle, Loader2, RotateCcw, AlertCircle, Eye } from 'lucide-react';
import api from '../lib/api';

/**
 * Parse a raw actionable steps string into an array of clean bullet strings.
 * Strips leading numbers ("1. ", "2) ") and blank lines.
 */
function parseSteps(text) {
  if (!text) return [];
  return text
    .split('\n')
    .map(line => line.replace(/^\d+[\.\)]\s+/, '').replace(/^[•\-]\s*/, '').trim())
    .filter(Boolean);
}

function StepsPreview({ text }) {
  const steps = parseSteps(text);
  if (!steps.length) {
    return <p className="text-xs text-slate-400 italic py-2">No actionable steps yet.</p>;
  }
  return (
    <ul className="space-y-1.5 py-1">
      {steps.map((step, i) => (
        <li key={i} className="flex items-start gap-2 text-sm text-slate-700">
          <span className="mt-0.5 w-5 h-5 rounded-full bg-indigo-100 text-indigo-600 text-[11px] font-bold flex items-center justify-center shrink-0">
            {i + 1}
          </span>
          <span className="leading-snug">{step}</span>
        </li>
      ))}
    </ul>
  );
}

export default function ActionableEditor({ ticket, aiOutput, onActionTaken }) {
  const [text, setText] = useState('');
  const [editing, setEditing] = useState(false);
  const [posting, setPosting] = useState(false);
  const [toast, setToast] = useState(null);

  const originalText = aiOutput?.actionable_steps != null ? String(aiOutput.actionable_steps) : '';
  const wasEdited = text.trim() !== originalText.trim();

  useEffect(() => {
    setText(aiOutput?.actionable_steps != null ? String(aiOutput.actionable_steps) : '');
    setEditing(false);
  }, [aiOutput]);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const handlePost = async (decision) => {
    setPosting(true);
    try {
      await api.post(`/api/tickets/${ticket.id}/post`, {
        final_actionable: text,
        qa_decision: decision,
        was_edited: wasEdited,
      });
      showToast(`✓ Posted to ClickUp as "${decision}"`);
      setTimeout(() => onActionTaken(), 1000);
    } catch (err) {
      showToast('Failed to post. Please try again.', 'error');
    } finally {
      setPosting(false);
    }
  };

  const handleReject = async () => {
    setPosting(true);
    try {
      await api.post(`/api/tickets/${ticket.id}/reject`);
      showToast('Ticket rejected');
      setTimeout(() => onActionTaken(), 1000);
    } catch (err) {
      showToast('Failed to reject. Please try again.', 'error');
    } finally {
      setPosting(false);
    }
  };

  if (!aiOutput) return null;

  return (
    <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
      {/* Header */}
      <div className="px-3 py-2.5 border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Edit3 size={13} className="text-slate-500" />
          <span className="text-xs font-semibold text-slate-700">Actionable Steps</span>
          {wasEdited && (
            <span className="text-xs bg-amber-50 text-amber-600 border border-amber-100 px-1.5 py-0.5 rounded font-medium">
              edited
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {wasEdited && (
            <button
              onClick={() => { setText(originalText); setEditing(false); }}
              className="text-xs text-slate-400 hover:text-slate-600 flex items-center gap-1 transition-colors"
            >
              <RotateCcw size={11} />
              Reset
            </button>
          )}
          <button
            onClick={() => setEditing(e => !e)}
            className="text-xs text-slate-400 hover:text-indigo-600 flex items-center gap-1 transition-colors"
          >
            {editing ? <><Eye size={11} /> Preview</> : <><Edit3 size={11} /> Edit</>}
          </button>
        </div>
      </div>

      {/* Preview or Editor */}
      <div className="px-3 py-2.5 min-h-[120px]">
        {editing ? (
          <textarea
            value={text}
            onChange={e => setText(e.target.value)}
            disabled={posting}
            rows={10}
            className="w-full text-sm text-slate-700 font-mono leading-relaxed resize-none focus:outline-none disabled:opacity-60"
            placeholder="Actionable steps will appear here..."
          />
        ) : (
          <StepsPreview text={text} />
        )}
      </div>

      {/* Actions */}
      <div className="px-3 py-2.5 border-t border-slate-100 flex items-center gap-2 bg-slate-50">
        {!wasEdited ? (
          <button
            onClick={() => handlePost('approved')}
            disabled={posting || !text.trim()}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-md disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {posting ? <Loader2 size={12} className="animate-spin" /> : <CheckCircle size={12} />}
            Approve & Post
          </button>
        ) : (
          <button
            onClick={() => handlePost('edited')}
            disabled={posting || !text.trim()}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-md disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {posting ? <Loader2 size={12} className="animate-spin" /> : <Edit3 size={12} />}
            Edit & Post
          </button>
        )}

        <button
          onClick={handleReject}
          disabled={posting}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-red-50 text-red-600 border border-red-200 hover:border-red-300 text-xs font-semibold rounded-md disabled:opacity-50 disabled:cursor-not-allowed transition-colors ml-auto"
        >
          {posting ? <Loader2 size={12} className="animate-spin" /> : <XCircle size={12} />}
          Reject
        </button>
      </div>

      {/* Toast */}
      {toast && (
        <div className={`mx-3 mb-3 flex items-center gap-2 px-3 py-2 rounded-md text-xs font-medium ${
          toast.type === 'error'
            ? 'bg-red-50 text-red-700 border border-red-200'
            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
        }`}>
          {toast.type === 'error' ? <AlertCircle size={12} /> : <CheckCircle size={12} />}
          {toast.message}
        </div>
      )}
    </div>
  );
}
