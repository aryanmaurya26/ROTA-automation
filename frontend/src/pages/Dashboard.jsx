import { useState } from 'react';
import { Bot, Wifi, WifiOff } from 'lucide-react';
import TicketQueue from '../components/TicketQueue';
import TicketDetail from '../components/TicketDetail';
import { useTickets } from '../hooks/useTickets';
import { useTicketDetail } from '../hooks/useTicketDetail';

export default function Dashboard() {
  const [selectedTicketId, setSelectedTicketId] = useState(null);
  const { tickets, loading: queueLoading, error: queueError, refetch } = useTickets();
  const { detail, loading: detailLoading, reanalyze, reanalyzing, fetchDetail } = useTicketDetail(selectedTicketId);

  const pendingCount = tickets.filter(t => t.status === 'pending').length;

  const handleSelectTicket = (id) => {
    setSelectedTicketId(id);
  };

  const handleActionTaken = () => {
    // Refresh both the queue and the current ticket detail to reflect new status
    refetch();
    fetchDetail();
  };

  return (
    <div className="flex flex-col h-screen bg-slate-100">
      {/* Top Nav */}
      <header className="bg-white border-b border-slate-200 shrink-0">
        <div className="flex items-center justify-between px-5 py-3">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 bg-indigo-600 rounded-lg flex items-center justify-center">
              <Bot size={15} className="text-white" />
            </div>
            <div>
              <span className="text-sm font-bold text-slate-800">ROTA QA</span>
              <span className="text-xs text-slate-400 ml-1.5">AI-Powered Dashboard</span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {/* Connection status */}
            <div className={`flex items-center gap-1.5 text-xs font-medium ${queueError ? 'text-amber-600' : 'text-emerald-600'}`}>
              {queueError
                ? <><WifiOff size={12} /> Disconnected</>
                : <><Wifi size={12} /> Live</>
              }
            </div>
            {/* Pending badge */}
            <div className="flex items-center gap-1.5 bg-slate-100 rounded-full px-3 py-1">
              <span className="text-xs text-slate-500">Pending</span>
              <span className="text-xs font-bold bg-indigo-100 text-indigo-700 rounded-full px-1.5 min-w-5 text-center">
                {pendingCount}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Panel */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left: Queue */}
        <div className="w-72 shrink-0 overflow-hidden flex flex-col">
          <TicketQueue
            tickets={tickets}
            loading={queueLoading}
            selectedTicketId={selectedTicketId}
            onSelectTicket={handleSelectTicket}
            onRefresh={refetch}
          />
        </div>

        {/* Right: Detail */}
        <div className="flex-1 overflow-hidden flex flex-col bg-white">
          <TicketDetail
            detail={detail}
            loading={detailLoading}
            onActionTaken={handleActionTaken}
            onReanalyze={reanalyze}
            reanalyzing={reanalyzing}
          />
        </div>
      </div>
    </div>
  );
}
