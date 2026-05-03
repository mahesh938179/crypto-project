import { useState, useEffect } from 'react';
import client from '../api/client';
import toast from 'react-hot-toast';
import { HiOutlinePlus, HiOutlineTrash } from 'react-icons/hi';

const formatPrice = (p) => {
  if (p === null || p === undefined) return '—';
  if (p >= 1) return p.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (p >= 0.01) return p.toLocaleString(undefined, { minimumFractionDigits: 4, maximumFractionDigits: 4 });
  return p.toLocaleString(undefined, { minimumFractionDigits: 8, maximumFractionDigits: 8 });
};

export default function WatchlistPage() {
  const [items, setItems] = useState([]);
  const [newSymbol, setNewSymbol] = useState('');
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [allSymbols, setAllSymbols] = useState([]);

  useEffect(() => {
    const fetchSymbols = async () => {
      try {
        const res = await client.get('/symbols');
        setAllSymbols(res.data);
      } catch (err) { console.error(err); }
    };
    fetchSymbols();
  }, []);

  const fetchWatchlist = async () => {
    try {
      const res = await client.get('/watchlist');
      setItems(res.data);
    } catch (err) {
      toast.error('Failed to load watchlist');
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchWatchlist(); }, []);

  const addCoin = async (e) => {
    e.preventDefault();
    if (!newSymbol.trim()) return;
    setAdding(true);
    try {
      await client.post(`/watchlist/${newSymbol.trim()}`);
      setNewSymbol('');
      toast.success('Added to watchlist!');
      fetchWatchlist();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to add');
    } finally { setAdding(false); }
  };

  const removeCoin = async (symbol) => {
    try {
      await client.delete(`/watchlist/${symbol}`);
      toast.success('Removed from watchlist');
      setItems((prev) => prev.filter((i) => i.symbol !== symbol));
    } catch (err) { toast.error('Failed to remove'); }
  };

  const signalBadge = (signal) => {
    const cls = signal === 'BUY' ? 'badge-buy' : signal === 'SELL' ? 'badge-sell' : 'badge-hold';
    return <span className={`badge ${cls}`}>{signal || '—'}</span>;
  };

  return (
    <div className="page-container animate-in">
      <h1 className="page-title">Watchlist</h1>
      <form onSubmit={addCoin} style={{ display: 'flex', gap: 8, marginBottom: 24 }}>
        <input className="input-field" style={{ maxWidth: 300 }} placeholder="Add symbol (e.g. BTCUSDT)"
          list="symbol-suggestions" value={newSymbol} onChange={(e) => setNewSymbol(e.target.value.toUpperCase())} />
        <datalist id="symbol-suggestions">
          {allSymbols.map(s => <option key={s} value={s} />)}
        </datalist>
        <button type="submit" className="btn btn-primary" disabled={adding}>
          <HiOutlinePlus size={16} /> {adding ? 'Adding...' : 'Add'}
        </button>
      </form>

      {loading ? <div className="loader" /> : items.length === 0 ? (
        <div className="glass-card" style={{ textAlign: 'center', padding: 60, color: '#64748b' }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>⭐</div>
          <div style={{ fontSize: 16, fontWeight: 600 }}>Your watchlist is empty</div>
          <div style={{ fontSize: 13, marginTop: 4 }}>Add coins to track their signals</div>
        </div>
      ) : (
        <div className="glass-card" style={{ padding: 0, overflow: 'hidden' }}>
          <table className="data-table">
            <thead>
              <tr><th>Symbol</th><th>Price</th><th>Signal</th><th>Confidence</th><th>Added</th><th></th></tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td style={{ fontWeight: 700 }}>{item.symbol}</td>
                  <td>{item.current_price ? `$${formatPrice(item.current_price)}` : '—'}</td>
                  <td>{signalBadge(item.signal)}</td>
                  <td>{item.confidence ? `${item.confidence.toFixed(1)}%` : '—'}</td>
                  <td style={{ color: '#64748b', fontSize: 13 }}>{new Date(item.added_at).toLocaleDateString()}</td>
                  <td>
                    <button onClick={() => removeCoin(item.symbol)} className="btn btn-ghost btn-sm" style={{ color: '#ef4444' }}>
                      <HiOutlineTrash size={15} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
