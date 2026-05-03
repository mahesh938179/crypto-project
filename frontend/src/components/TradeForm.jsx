import { useState, useEffect } from 'react';
import client from '../api/client';

export default function TradeForm({ onSubmit, loading }) {
  const [form, setForm] = useState({ symbol: '', type: 'BUY', price: '', amount: '', notes: '', take_profit: '', stop_loss: '', is_bot_trade: false });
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

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.symbol || !form.price || !form.amount) return;
    onSubmit({ 
      ...form, 
      price: parseFloat(form.price), 
      amount: parseFloat(form.amount),
      take_profit: form.take_profit ? parseFloat(form.take_profit) : null,
      stop_loss: form.stop_loss ? parseFloat(form.stop_loss) : null
    });
    setForm({ symbol: '', type: 'BUY', price: '', amount: '', notes: '', take_profit: '', stop_loss: '', is_bot_trade: false });
  };

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  return (
    <form onSubmit={handleSubmit} className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ fontSize: 16, fontWeight: 700 }}>Log Trade</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <div className="form-group">
          <label>Symbol</label>
          <input className="input-field" placeholder="BTCUSDT" list="symbol-suggestions" value={form.symbol} onChange={(e) => setForm({ ...form, symbol: e.target.value.toUpperCase() })} required />
          <datalist id="symbol-suggestions">
            {allSymbols.map(s => <option key={s} value={s} />)}
          </datalist>
        </div>
        <div className="form-group">
          <label>Type</label>
          <select className="input-field" value={form.type} onChange={update('type')}>
            <option value="BUY">BUY</option>
            <option value="SELL">SELL</option>
          </select>
        </div>
        <div className="form-group">
          <label>Price ($)</label>
          <input className="input-field" type="number" step="any" placeholder="67420" value={form.price} onChange={update('price')} required />
        </div>
        <div className="form-group">
          <label>Amount</label>
          <input className="input-field" type="number" step="any" placeholder="0.5" value={form.amount} onChange={update('amount')} required />
        </div>
        <div className="form-group">
          <label>Take Profit ($)</label>
          <input className="input-field" type="number" step="any" placeholder="Optional" value={form.take_profit} onChange={update('take_profit')} />
        </div>
        <div className="form-group">
          <label>Stop Loss ($)</label>
          <input className="input-field" type="number" step="any" placeholder="Optional" value={form.stop_loss} onChange={update('stop_loss')} />
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <input type="checkbox" id="bot_check" checked={form.is_bot_trade} onChange={(e) => setForm({...form, is_bot_trade: e.target.checked})} />
        <label htmlFor="bot_check" style={{ fontSize: 13, color: '#94a3b8' }}>Enable AI Bot Monitoring</label>
      </div>
      <div className="form-group">
        <label>Notes (optional)</label>
        <input className="input-field" placeholder="e.g. Breakout trade" value={form.notes} onChange={update('notes')} />
      </div>
      <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? 'Saving...' : 'Log Trade'}</button>
    </form>
  );
}
