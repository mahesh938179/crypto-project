import { useState, useEffect } from 'react';
import client from '../api/client';
import toast from 'react-hot-toast';
import { HiOutlineTrash, HiOutlineBell } from 'react-icons/hi';

export default function AlertsPage() {
  const [chatId, setChatId] = useState('');
  const [symbols, setSymbols] = useState('');
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(false);

  const fetchAlerts = async () => {
    try {
      const res = await client.get('/alerts');
      setAlerts(res.data);
    } catch (err) { toast.error('Failed to load alerts'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchAlerts(); }, []);

  const setupAlerts = async (e) => {
    e.preventDefault();
    if (!chatId.trim() || !symbols.trim()) return;
    setSaving(true);
    try {
      const symbolList = symbols.split(',').map((s) => s.trim()).filter(Boolean);
      await client.post('/alerts/setup', { telegram_chat_id: chatId.trim(), symbols: symbolList });
      toast.success('Alerts configured!');
      setSymbols('');
      fetchAlerts();
    } catch (err) { toast.error(err.response?.data?.detail || 'Failed to setup alerts'); }
    finally { setSaving(false); }
  };

  const checkAlerts = async () => {
    setChecking(true);
    try {
      const res = await client.get('/alerts/check');
      const { triggered } = res.data;
      if (triggered.length === 0) toast('No signals triggered', { icon: '📊' });
      else toast.success(`${triggered.length} alert(s) triggered!`);
    } catch (err) { toast.error('Failed to check alerts'); }
    finally { setChecking(false); }
  };

  const deleteAlert = async (id) => {
    try {
      await client.delete(`/alerts/${id}`);
      setAlerts((prev) => prev.filter((a) => a.id !== id));
      toast.success('Alert deleted');
    } catch (err) { toast.error('Failed to delete'); }
  };

  return (
    <div className="page-container animate-in">
      <h1 className="page-title">Telegram Alerts</h1>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, marginBottom: 24 }}>
        {/* Setup Form */}
        <form onSubmit={setupAlerts} className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ fontSize: 16, fontWeight: 700 }}>Setup Alerts</div>
          <div className="form-group">
            <label>Telegram Chat ID</label>
            <input className="input-field" placeholder="e.g. 123456789" value={chatId} onChange={(e) => setChatId(e.target.value)} required />
          </div>
          <div className="form-group">
            <label>Symbols (comma separated)</label>
            <input className="input-field" placeholder="BTCUSDT, ETHUSDT, SOLUSDT" value={symbols} onChange={(e) => setSymbols(e.target.value.toUpperCase())} required />
          </div>
          <div style={{ fontSize: 12, color: '#64748b', lineHeight: 1.5 }}>
            Set your TELEGRAM_BOT_TOKEN in the backend .env file. Get your chat ID by messaging @userinfobot on Telegram.
          </div>
          <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Alerts'}</button>
        </form>

        {/* Check Alerts */}
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: 16 }}>
          <HiOutlineBell size={48} style={{ color: '#06b6d4' }} />
          <div style={{ fontSize: 16, fontWeight: 700 }}>Check Signals Now</div>
          <div style={{ fontSize: 13, color: '#64748b', textAlign: 'center' }}>
            Manually check all active alerts and send Telegram notifications for BUY/SELL signals.
          </div>
          <button onClick={checkAlerts} className="btn btn-primary" disabled={checking}>
            {checking ? 'Checking...' : 'Check Alerts'}
          </button>
        </div>
      </div>

      {/* Active Alerts */}
      <div className="glass-card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.06)', fontWeight: 700 }}>
          Active Alerts ({alerts.length})
        </div>
        {loading ? <div className="loader" /> : alerts.length === 0 ? (
          <div style={{ padding: 40, textAlign: 'center', color: '#64748b' }}>No alerts configured</div>
        ) : (
          <table className="data-table">
            <thead><tr><th>Symbol</th><th>Chat ID</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {alerts.map((a) => (
                <tr key={a.id}>
                  <td style={{ fontWeight: 700 }}>{a.symbol}</td>
                  <td style={{ color: '#94a3b8' }}>{a.telegram_chat_id}</td>
                  <td><span className={`badge ${a.is_active ? 'badge-buy' : 'badge-neutral'}`}>{a.is_active ? 'Active' : 'Inactive'}</span></td>
                  <td>
                    <button onClick={() => deleteAlert(a.id)} className="btn btn-ghost btn-sm" style={{ color: '#ef4444' }}>
                      <HiOutlineTrash size={15} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
