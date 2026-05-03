import { useState, useEffect } from 'react';
import client from '../api/client';
import TradeForm from '../components/TradeForm';
import PriceChart from '../components/PriceChart';
import toast from 'react-hot-toast';
import { HiOutlineTrash, HiOutlineChartPie, HiOutlineTrendingUp, HiOutlineTrendingDown } from 'react-icons/hi';
import { Doughnut } from 'react-chartjs-2';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';

ChartJS.register(ArcElement, Tooltip, Legend);

const formatPrice = (p) => {
  if (p === null || p === undefined) return '—';
  if (p >= 1) return p.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (p >= 0.01) return p.toLocaleString(undefined, { minimumFractionDigits: 4, maximumFractionDigits: 4 });
  return p.toLocaleString(undefined, { minimumFractionDigits: 8, maximumFractionDigits: 8 });
};

export default function PortfolioPage() {
  const [portfolio, setPortfolio] = useState({ 
    trades: [], 
    positions: [], 
    cash_balance: 0, 
    total_value: 0, 
    total_assets_value: 0,
    total_pnl_percent: 0,
    allocation: [],
    best_performer: null,
    worst_performer: null
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeChartData, setActiveChartData] = useState(null);
  const [chartLoading, setChartLoading] = useState(false);

  const fetchPortfolio = async () => {
    try {
      const res = await client.get('/portfolio');
      setPortfolio(res.data);
      
      // Fetch chart for the first position if it exists
      if (res.data.positions.length > 0) {
        fetchChartData(res.data.positions[0].symbol);
      }
    } catch (err) { toast.error('Failed to load portfolio'); }
    finally { setLoading(false); }
  };

  const fetchChartData = async (symbol) => {
    setChartLoading(true);
    try {
      const res = await client.get(`/predict/${symbol}`);
      setActiveChartData(res.data);
    } catch (err) { console.error('Failed to load chart'); }
    finally { setChartLoading(false); }
  };

  useEffect(() => { fetchPortfolio(); }, []);

  const handleTrade = async (trade) => {
    setSaving(true);
    try {
      await client.post('/portfolio/trade', trade);
      toast.success('Position updated!');
      fetchPortfolio();
    } catch (err) { toast.error(err.response?.data?.detail || 'Failed to update position'); }
    finally { setSaving(false); }
  };

  const deleteTrade = async (id) => {
    if (!window.confirm('Remove this transaction? This will revert the balance change.')) return;
    try {
      await client.delete(`/portfolio/trade/${id}`);
      toast.success('Transaction removed');
      fetchPortfolio();
    } catch (err) { toast.error('Failed to remove'); }
  };

  const handleReset = async () => {
    if (!window.confirm('Reset all positions and wallet balance?')) return;
    try {
      await client.post('/portfolio/reset');
      toast.success('Account reset to $100,000');
      fetchPortfolio();
    } catch (err) { toast.error('Reset failed'); }
  };

  const closePosition = async (symbol) => {
    if (!window.confirm(`Close ${symbol} at current market price?`)) return;
    try {
      await client.post(`/portfolio/close/${symbol}`);
      toast.success(`${symbol} closed successfully`);
      fetchPortfolio();
    } catch (err) { toast.error('Failed to close position'); }
  };

  const [aiAdvice, setAiAdvice] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  useEffect(() => {
    const fetchAiAdvice = async () => {
      if (portfolio.trades.length === 0) return;
      setAiLoading(true);
      try {
        const res = await client.get('/ai/portfolio-check');
        setAiAdvice(res.data.advice);
      } catch (err) { setAiAdvice('AI Portfolio Advisor is currently offline.'); }
      finally { setAiLoading(false); }
    };
    if (!loading) fetchAiAdvice();
  }, [loading, portfolio.trades.length]);

  const pnlColor = (v) => v > 0 ? '#00c087' : v < 0 ? '#ff3b30' : '#94a3b8';

  const chartData = {
    labels: portfolio.allocation.map(a => a.symbol),
    datasets: [{
      data: portfolio.allocation.map(a => a.percentage),
      backgroundColor: [
        '#5e5ce6', '#32d74b', '#ff9f0a', '#ff3b30', '#64d2ff', '#bf5af2', '#ff375f', '#00c087'
      ],
      borderWidth: 0,
    }]
  };

  const unrealizedTotal = portfolio.positions.reduce((sum, p) => sum + p.unrealized_pnl, 0);

  return (
    <div className="page-container animate-in" style={{ maxWidth: 1400 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h1 className="page-title" style={{ marginBottom: 4 }}>Exchange Wallet</h1>
          <div style={{ fontSize: 13, color: '#64748b' }}>Account Overview & Open Positions</div>
        </div>
        <button onClick={handleReset} className="btn btn-ghost" style={{ color: '#ef4444', borderColor: 'rgba(239, 68, 68, 0.2)' }}>Reset Account</button>
      </div>

      {/* Exchange Summary Header */}
      <div className="glass-card" style={{ marginBottom: 24, padding: '24px 32px', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 32 }}>
        <div>
          <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 8, fontWeight: 700, letterSpacing: '0.05em' }}>MARGIN BALANCE</div>
          <div style={{ fontSize: 28, fontWeight: 800, color: '#f1f5f9' }}>${portfolio.total_value?.toLocaleString()}</div>
          <div style={{ fontSize: 13, color: pnlColor(portfolio.total_pnl_percent), fontWeight: 700, marginTop: 4 }}>
             ROE: {portfolio.total_pnl_percent > 0 ? '+' : ''}{portfolio.total_pnl_percent.toFixed(2)}%
          </div>
        </div>
        <div>
          <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 8, fontWeight: 700, letterSpacing: '0.05em' }}>WALLET BALANCE (CASH)</div>
          <div style={{ fontSize: 28, fontWeight: 800 }}>${portfolio.cash_balance?.toLocaleString()}</div>
          <div style={{ fontSize: 13, color: '#64748b', marginTop: 4 }}>Available for trading</div>
        </div>
        <div>
          <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 8, fontWeight: 700, letterSpacing: '0.05em' }}>UNREALIZED PNL</div>
          <div style={{ fontSize: 28, fontWeight: 800, color: pnlColor(unrealizedTotal) }}>
            {unrealizedTotal > 0 ? '+' : ''}${unrealizedTotal.toLocaleString()}
          </div>
          <div style={{ fontSize: 13, color: '#64748b', marginTop: 4 }}>Running positions profit</div>
        </div>
        <div>
          <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 8, fontWeight: 700, letterSpacing: '0.05em' }}>BEST POSITIONS</div>
          <div style={{ fontSize: 28, fontWeight: 800, color: '#00c087' }}>{portfolio.best_performer || 'NONE'}</div>
          <div style={{ fontSize: 13, color: '#64748b', marginTop: 4 }}>Top ROI Asset</div>
        </div>
      </div>

      {/* Dynamic Price Chart for Main Position */}
      {activeChartData && (
        <div className="glass-card" style={{ marginBottom: 24, padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
             <div style={{ fontSize: 14, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
               <span style={{ color: '#5e5ce6' }}>📈</span> {activeChartData.symbol} LIVE PERFORMANCE
             </div>
             <div style={{ fontSize: 18, fontWeight: 800 }}>${formatPrice(activeChartData.current_price)}</div>
          </div>
          <div style={{ height: 300 }}>
            <PriceChart 
              prices={activeChartData.prices} 
              timestamps={activeChartData.timestamps} 
              entry={portfolio.positions[0]?.avg_buy_price}
              tp={portfolio.positions[0]?.take_profit}
              sl={portfolio.positions[0]?.stop_loss}
            />
          </div>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 380px', gap: 24, marginBottom: 24 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {/* Positions Terminal */}
          <div className="glass-card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '14px 20px', fontWeight: 800, borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', gap: 10, fontSize: 14 }}>
              <div style={{ width: 4, height: 16, background: '#5e5ce6', borderRadius: 2 }} />
              ACTIVE POSITIONS
            </div>
            {portfolio.positions.length === 0 ? (
              <div style={{ padding: 80, textAlign: 'center', color: '#64748b' }}>
                <div style={{ fontSize: 48, marginBottom: 16 }}>⚡</div>
                <div style={{ fontWeight: 600 }}>No Open Positions</div>
                <div style={{ fontSize: 13, marginTop: 4 }}>Execute a trade to see it in the dashboard</div>
              </div>
            ) : (
              <table className="data-table">
                <thead>
                  <tr style={{ background: 'rgba(255,255,255,0.01)' }}>
                    <th>SYMBOL</th>
                    <th>SIZE</th>
                    <th>ENTRY PRICE</th>
                    <th>MARK PRICE</th>
                    <th>TP / SL</th>
                    <th>VALUE</th>
                    <th>ROE% (PNL)</th>
                    <th>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {portfolio.positions.map((pos) => (
                    <tr key={pos.symbol}>
                      <td>
                        <div style={{ fontWeight: 800, color: '#f1f5f9' }}>{pos.symbol}</div>
                        <div style={{ fontSize: 10, color: pos.is_bot_controlled ? '#32d74b' : '#5e5ce6', fontWeight: 700 }}>
                          {pos.is_bot_controlled ? 'AI BOT ACTIVE' : 'MANUAL / PERP'}
                        </div>
                      </td>
                      <td style={{ fontWeight: 600 }}>{pos.amount}</td>
                      <td style={{ color: '#94a3b8' }}>${formatPrice(pos.avg_buy_price)}</td>
                      <td style={{ color: '#64d2ff', fontWeight: 600 }}>${formatPrice(pos.current_price)}</td>
                      <td>
                        <div style={{ fontSize: 11, color: '#10b981', fontWeight: 700 }}>TP: {pos.take_profit ? `$${formatPrice(pos.take_profit)}` : '—'}</div>
                        <div style={{ fontSize: 11, color: '#ef4444', fontWeight: 700 }}>SL: {pos.stop_loss ? `$${formatPrice(pos.stop_loss)}` : '—'}</div>
                      </td>
                      <td style={{ fontWeight: 700 }}>${pos.value.toLocaleString()}</td>
                      <td>
                        <div style={{ fontWeight: 800, color: pnlColor(pos.pnl_percent) }}>
                          {pos.pnl_percent > 0 ? '+' : ''}{pos.pnl_percent}%
                        </div>
                        <div style={{ fontSize: 11, color: pnlColor(pos.unrealized_pnl) }}>
                          ({pos.unrealized_pnl > 0 ? '+' : ''}${pos.unrealized_pnl.toLocaleString()})
                        </div>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button 
                          onClick={() => closePosition(pos.symbol)} 
                          className="btn btn-sm" 
                          style={{ background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', border: '1px solid rgba(239, 68, 68, 0.2)', fontWeight: 800, fontSize: 10 }}
                        >
                          CLOSE
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
             {/* Allocation Chart */}
            <div className="glass-card" style={{ padding: 24 }}>
              <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
                <HiOutlineChartPie color="#5e5ce6" /> PORTFOLIO ALLOCATION
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 32 }}>
                <div style={{ width: 140, height: 140 }}>
                  <Doughnut data={chartData} options={{ 
                    cutout: '80%', 
                    plugins: { legend: { display: false } } 
                  }} />
                </div>
                <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr', gap: 8 }}>
                  {portfolio.allocation.map((a, i) => (
                    <div key={a.symbol} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div style={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: chartData.datasets[0].backgroundColor[i] }} />
                        <span style={{ fontSize: 12, fontWeight: 600 }}>{a.symbol}</span>
                      </div>
                      <span style={{ fontSize: 12, color: '#94a3b8' }}>{a.percentage}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Performance Stats */}
            <div className="glass-card" style={{ padding: 24 }}>
              <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
                <HiOutlineTrendingUp color="#32d74b" /> MARKET EXPOSURE
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 13, color: '#94a3b8' }}>Total Asset Exposure</span>
                  <span style={{ fontSize: 13, fontWeight: 700 }}>${portfolio.total_assets_value.toLocaleString()}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 13, color: '#94a3b8' }}>Net Leverage</span>
                  <span style={{ fontSize: 13, fontWeight: 700 }}>1.00x</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 13, color: '#94a3b8' }}>Account Health</span>
                  <span style={{ fontSize: 13, fontWeight: 700, color: '#32d74b' }}>EXCELLENT</span>
                </div>
                <div style={{ marginTop: 8, height: 4, background: 'rgba(255,255,255,0.05)', borderRadius: 2 }}>
                   <div style={{ width: '100%', height: '100%', background: '#32d74b', borderRadius: 2 }} />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <TradeForm onSubmit={handleTrade} loading={saving} />
          
          <div className="glass-card" style={{ background: 'rgba(94, 92, 230, 0.05)', border: '1px solid rgba(94, 92, 230, 0.2)' }}>
            <div style={{ fontWeight: 800, marginBottom: 12, fontSize: 13, color: '#5e5ce6', display: 'flex', alignItems: 'center', gap: 8 }}>
               <span style={{ fontSize: 16 }}>🧠</span> AI PORTFOLIO ADVISOR
            </div>
            <div style={{ fontSize: 13, color: '#f1f5f9', lineHeight: 1.6, fontWeight: 500 }}>
              {aiLoading ? 'Analyzing your portfolio strategy...' : (aiAdvice || 'Execute trades to receive personalized AI analysis of your portfolio.')}
            </div>
          </div>
        </div>
      </div>

      {/* Transaction Log */}
      <div className="glass-card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.06)', fontWeight: 800, fontSize: 14 }}>
          TRANSACTION LOG
        </div>
        {loading ? <div className="loader" /> : portfolio.trades.length === 0 ? (
          <div style={{ padding: 40, textAlign: 'center', color: '#64748b' }}>No recent history</div>
        ) : (
          <table className="data-table">
            <thead>
              <tr><th>DATE</th><th>SYMBOL</th><th>SIDE</th><th>PRICE</th><th>AMOUNT</th><th>TOTAL</th><th></th></tr>
            </thead>
            <tbody>
              {portfolio.trades.map((t) => (
                <tr key={t.id}>
                  <td style={{ fontSize: 12, color: '#94a3b8' }}>{new Date(t.date).toLocaleString()}</td>
                  <td style={{ fontWeight: 800 }}>{t.symbol}</td>
                  <td><span className={`badge ${t.type === 'BUY' ? 'badge-buy' : 'badge-sell'}`} style={{ padding: '4px 12px' }}>{t.type}</span></td>
                  <td style={{ fontWeight: 600 }}>${formatPrice(t.price)}</td>
                  <td>{t.amount}</td>
                  <td style={{ fontWeight: 700 }}>${(t.price * t.amount).toLocaleString()}</td>
                  <td style={{ textAlign: 'right' }}>
                    <button onClick={() => deleteTrade(t.id)} className="btn btn-ghost btn-sm" style={{ color: '#ef4444' }}>
                      <HiOutlineTrash size={14} />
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
