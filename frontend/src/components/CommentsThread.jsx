import { MessageSquare } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

function getInitials(name) {
  return name
    .split(' ')
    .slice(0, 2)
    .map(w => w[0])
    .join('')
    .toUpperCase();
}

const avatarColors = ['bg-violet-100 text-violet-700', 'bg-sky-100 text-sky-700', 'bg-rose-100 text-rose-700', 'bg-emerald-100 text-emerald-700'];

export default function CommentsThread({ comments }) {
  if (!comments || comments.length === 0) {
    return (
      <div className="flex items-center gap-2 py-2 text-slate-400">
        <MessageSquare size={14} />
        <span className="text-xs">No comments yet</span>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {[...comments].reverse().map((comment, i) => {
        let timeAgo = null;
        try {
          if (comment.created_at) {
            timeAgo = formatDistanceToNow(new Date(comment.created_at), { addSuffix: true });
          }
        } catch {
          // invalid date — omit timestamp
        }
        const colorClass = avatarColors[i % avatarColors.length];
        return (
          <div key={i} className="flex gap-2.5">
            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5 ${colorClass}`}>
              {getInitials(comment.author)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline gap-2">
                <span className="text-xs font-semibold text-slate-700">{comment.author}</span>
                {timeAgo && <span className="text-xs text-slate-400">{timeAgo}</span>}
              </div>
              <p className="text-xs text-slate-600 leading-relaxed mt-0.5">{comment.text}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
