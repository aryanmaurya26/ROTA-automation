import { Brain, Target, BookOpen, Lightbulb, Loader2, AlertTriangle, RefreshCw } from 'lucide-react';
import { ClassificationBadge, ConfidenceBadge } from './StatusBadge';

export default function AIOutputPanel({ aiOutput, onReanalyze, reanalyzing }) {
  if (!aiOutput) return null;

  // AI analysis is still running
  if (aiOutput.status === 'pending' || aiOutput.status === 'skipped') {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-4 flex flex-col items-center gap-3 text-center">
        <Loader2 size={20} className="animate-spin text-indigo-400" />
        <div>
          <p className="text-sm font-medium text-slate-600">AI analysis in progress</p>
          <p className="text-xs text-slate-400 mt-0.5">This usually takes 10–30 seconds</p>
        </div>
        {onReanalyze && (
          <button
            onClick={onReanalyze}
            disabled={reanalyzing}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-indigo-600 border border-indigo-200 rounded-md hover:bg-indigo-50 disabled:opacity-50 transition-colors"
          >
            <RefreshCw size={11} className={reanalyzing ? 'animate-spin' : ''} />
            {reanalyzing ? 'Running…' : 'Run now'}
          </button>
        )}
      </div>
    );
  }

  // AI analysis failed
  if (aiOutput.status === 'failed') {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 flex flex-col items-center gap-3 text-center">
        <AlertTriangle size={18} className="text-red-400" />
        <div>
          <p className="text-sm font-medium text-red-700">AI analysis failed</p>
          {aiOutput.error && (
            <p className="text-xs text-red-500 mt-0.5 font-mono">{aiOutput.error}</p>
          )}
        </div>
        {onReanalyze && (
          <button
            onClick={onReanalyze}
            disabled={reanalyzing}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-red-500 hover:bg-red-600 rounded-md disabled:opacity-50 transition-colors"
          >
            <RefreshCw size={11} className={reanalyzing ? 'animate-spin' : ''} />
            {reanalyzing ? 'Running…' : 'Retry Analysis'}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-100">
      {/* Header row */}
      <div className="px-3 py-2.5 flex items-center gap-2">
        <Brain size={14} className="text-indigo-500 shrink-0" />
        <span className="text-xs font-semibold text-slate-700">AI Analysis</span>
        <div className="ml-auto flex items-center gap-1.5">
          <ClassificationBadge classification={aiOutput.classification} />
          <ConfidenceBadge confidence={aiOutput.confidence} />
        </div>
      </div>

      <div className="px-3 py-2.5 space-y-3">
        {/* Cause */}
        {aiOutput.cause && (
          <Section icon={<Target size={12} className="text-rose-500" />} label="Cause">
            <p className="text-xs text-slate-600 leading-relaxed">{aiOutput.cause}</p>
          </Section>
        )}

        {/* Matched SOP */}
        <Section icon={<BookOpen size={12} className="text-indigo-500" />} label="Matched SOP">
          {aiOutput.matched_sop ? (
            <span className="inline-block text-xs font-medium text-indigo-700 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded">
              {aiOutput.matched_sop}
            </span>
          ) : (
            <span className="text-xs text-slate-400 italic">No SOP matched</span>
          )}
        </Section>

        {/* Reasoning */}
        {aiOutput.reasoning && (
          <Section icon={<Lightbulb size={12} className="text-amber-500" />} label="Reasoning">
            <p className="text-xs text-slate-600 leading-relaxed">{aiOutput.reasoning}</p>
          </Section>
        )}
      </div>
    </div>
  );
}

function Section({ icon, label, children }) {
  return (
    <div>
      <div className="flex items-center gap-1.5 mb-1">
        {icon}
        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{label}</span>
      </div>
      {children}
    </div>
  );
}
