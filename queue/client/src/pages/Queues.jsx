import { useCallback, useEffect, useState } from 'react';
import { api, formatMoney } from '../api.js';
import { useAuth } from '../auth.jsx';
import QueueView from '../components/QueueView.jsx';
import Ticket from '../components/Ticket.jsx';

const EMPTY = { size: 0, isEmpty: true, front: null, items: [] };
const POLL_MS = 2000;

export default function Queues() {
  const { user } = useAuth();
  const canAct = user.role === 'clerk';
  const [queues, setQueues] = useState({ onProcess: EMPTY, claim: EMPTY });
  const [message, setMessage] = useState(null); // { kind: 'success' | 'error', text }
  const [ticket, setTicket] = useState(null);

  const refresh = useCallback(() => api.get('/queues').then(setQueues).catch(() => {}), []);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, POLL_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  async function act(path, describe) {
    try {
      const res = await api.post(path);
      setMessage({ kind: 'success', text: describe(res) });
      setTicket(res);
    } catch (err) {
      setMessage({ kind: 'error', text: err.message });
    }
    refresh();
  }

  const processNext = () =>
    act('/queues/on-process/next', (r) => `${r.order.orderNo} moved to Claim queue`);
  const claimNext = () =>
    act('/queues/claim/next', (r) =>
      `${r.order.orderNo} claimed by ${r.order.customerName} — sale recorded (${formatMoney(r.sale.totalCents)})`);

  const canServe = canAct && (queues.onProcess.size > 0 || queues.claim.size > 0);
  const serveNext = () => {
    if (queues.onProcess.size > 0) return processNext();
    if (queues.claim.size > 0) return claimNext();
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Queues</h1>
          <p className="muted">First in, first out. Only the front order can move.</p>
        </div>
        {canAct && (
          <button className="btn btn-primary" onClick={serveNext} disabled={!canServe}>
            Serve Next Order
          </button>
        )}
      </div>
      {message && (
        <p className={message.kind === 'error' ? 'error' : 'success'} role="status">{message.text}</p>
      )}
      {ticket && (
        <Ticket order={ticket.order} sale={ticket.sale} clerk={user.fullName} onClose={() => setTicket(null)} />
      )}
      <QueueView title="On Process" queue={queues.onProcess} actionLabel="Process Next Order"
        onAction={processNext} canAct={canAct} timeField="createdAt" />
      <QueueView title="Claim" queue={queues.claim} actionLabel="Claim Next Order"
        onAction={claimNext} canAct={canAct} timeField="processedAt" />
    </>
  );
}
