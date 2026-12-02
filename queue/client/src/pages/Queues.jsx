import { useCallback, useEffect, useState } from 'react';
import { api, formatMoney } from '../api.js';
import { useAuth } from '../auth.jsx';
import QueueView from '../components/QueueView.jsx';

const EMPTY = { size: 0, isEmpty: true, front: null, items: [] };
const POLL_MS = 2000;

export default function Queues() {
  const { user } = useAuth();
  const canAct = user.role === 'clerk';
  const [queues, setQueues] = useState({ onProcess: EMPTY, claim: EMPTY });
  const [message, setMessage] = useState(null); // { kind: 'success' | 'error', text }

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

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Queues</h1>
          <p className="muted">First in, first out. Only the front order can move.</p>
        </div>
      </div>
      {message && (
        <p className={message.kind === 'error' ? 'error' : 'success'} role="status">{message.text}</p>
      )}
      <QueueView title="On Process" queue={queues.onProcess} actionLabel="Process next order"
        onAction={processNext} canAct={canAct} timeField="createdAt" />
      <QueueView title="Claim" queue={queues.claim} actionLabel="Claim next order"
        onAction={claimNext} canAct={canAct} timeField="processedAt" />
    </>
  );
}
