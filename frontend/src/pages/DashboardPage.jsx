import { useState, useCallback, useEffect } from 'react';
import client from '../api/client';
import SignalBox from '../components/SignalBox';
import IndicatorCard from '../components/IndicatorCard';
import PriceChart from '../components/PriceChart';
import CountdownTimer from '../components/CountdownTimer';
import toast from 'react-hot-toast';

const formatPrice = (p) => {
  if (p === null || p === undefined) return '—';
  if (p >= 1) return p.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (p >= 0.01) return p.toLocaleString(undefined, { minimumFractionDigits: 4, maximumFractionDigits: 4 });
  return p.toLocaleString(undefined, { minimumFractionDigits: 8, maximumFractionDigits: 8 });
};

export default function DashboardPage() {
  const [symbol, setSymbol] = useState('BTCUSDT');
  const [searchInput, setSearchInput] = useState('BTCUSDT');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [allSymbols, setAllSymbols] = useState([]);
  const [aiAnalysis, setAiAnalysis] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  useEffect(() => {
    const fetchSymbols = async () => {
      try {
        const res = await client.get('/symbols');
        setAllSymbols(res.data);
      } catch (err) {
        console.error('Failed to fetch symbols', err);
      }
    };
    fetchSymbols();
  }, []);

  const [executing, setExecuting] = useState(false);

  const [aiSignal, setAiSignal] = useState(null);

  useEffect(() => {
    const fetchAi = async () => {
      if (!data?.symbol) return;
      setAiLoading(true);
      try {
        const res = await client.get(`/ai/analyze/${data.symbol}`);
        setAiAnalysis(res.data.analysis);
        
        // Parse for visual chart lines
        const text = res.data.analysis;
        const entry = parseFloat(text.match(/ENTRY:?\s*\**\s*\$?([\d,.]+)/i)?.[1]?.replace(/,/g, ''));
        const tp = parseFloat(text.match(/TAKE PROFIT:?\s*\**\s*\$?([\d,.]+)/i)?.[1]?.replace(/,/g, ''));
        const sl = parseFloat(text.match(/STOP LOSS:?\s*\**\s*\$?([\d,.]+)/i)?.[1]?.replace(/,/g, ''));
        setAiSignal({ entry, tp, sl });
        
      } catch (err) { 
        setAiAnalysis('AI insights currently unavailable.'); 
        setAiSignal(null);
      } finally { setAiLoading(false); }
    };
    fetchAi();
  }, [data?.symbol]);

  const executeBotTrade = async () => {
    if (!aiAnalysis || aiAnalysis.includes('unavailable')) return;
    
    // Highly robust regex to handle various AI formats, bolding, and symbols
    const findValue = (label) => {
      const regex = new RegExp(`${label}:?\\s*\\**\\s*\\$?([\\d,.]+)`, 'i');
      const match = aiAnalysis.match(regex);
      return match ? parseFloat(match[1].replace(/,/g, '')) : null;
    };

    const recMatch = aiAnalysis.match(/RECOMMENDATION:?\s*\**\s*(BUY|SELL|HOLD)/i);
    const rec = recMatch?.[1]?.toUpperCase();
    const entry = findValue('ENTRY');
    const tp = findValue('TAKE PROFIT');
    const sl = findValue('STOP LOSS');

    console.log('AI Signal Parsed:', { rec, entry, tp, sl });

    if (rec !== 'BUY' && rec !== 'SELL') {
      toast.error('AI recommends HOLD. No trade executed.');
      return;
    }

    if (!tp || !sl) {
      toast.error(`Missing levels! Parsed TP: ${tp || 'None'}, SL: ${sl || 'None'}. Check AI output format.`);
      return;
    }

    setExecuting(true);
    try {
      // Use the actual current market price for entry to avoid "instant profit" errors
      const actualEntry = data.current_price;
      await client.post('/portfolio/trade', {
        symbol: data.symbol,
        type: rec,
        price: actualEntry,
        amount: 0.1, 
        take_profit: tp,
        stop_loss: sl,
        is_bot_trade: true,
        notes: `AI Bot Trade (Live Entry: $${actualEntry})`
      });
      toast.success(`AI Bot executed ${rec} order at $${actualEntry}! Monitoring SL/TP...`);
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Execution failed');
    } finally {
      setExecuting(false);
    }
  };

  const fetchPrediction = useCallback(async (sym) => {
    const target = sym || symbol;
    if (!target) return;
    setLoading(true);
    try {
      const res = await client.get(`/predict/${target}`);
      setData(res.data);
      setSymbol(res.data.symbol);
    } catch (err) {
      toast.error(err.response?.data?.detail || `Failed to fetch ${target}`);
    } finally { setLoading(false); }
  }, [symbol]);

  const handleSearch = (e) => {
    e.preventDefault();
    if (!searchInput.trim()) return;
    fetchPrediction(searchInput.trim());
  };

  const handleRefresh = useCallback(() => {
    fetchPrediction();
    setRefreshKey((k) => k + 1);
  }, [fetchPrediction]);

  return (
    <div className="page-container animate-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16, marginBottom: 24 }}>
        <h1 className="page-title" style={{ marginBottom: 0 }}>Dashboard</h1>
        <form onSubmit={handleSearch} style={{ display: 'flex', gap: 8 }}>
          <input className="input-field" style={{ width: 200 }} placeholder="BTCUSDT" list="symbol-suggestions" value={searchInput}
            onChange={(e) => setSearchInput(e.target.value.toUpperCase())} />
          <datalist id="symbol-suggestions">
            {allSymbols.map(s => <option key={s} value={s} />)}
          </datalist>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? '...' : 'Analyze'}
          </button>
        </form>
      </div>

      {!data && !loading && (
        <div style={{ textAlign: 'center', padding: 80, color: '#64748b' }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>📊</div>
          <div style={{ fontSize: 18, fontWeight: 600, marginBottom: 8 }}>Enter a coin symbol to begin</div>
          <div style={{ fontSize: 14 }}>Try BTCUSDT, ETHUSDT, SOLUSDT, DOGEUSDT</div>
        </div>
      )}

      {loading && <div className="loader" />}

      {data && !loading && (
        <>
          <div style={{ display: 'flex', gap: 24, marginBottom: 24, alignItems: 'flex-start' }}>
            <div style={{ flex: 1 }}>
              <div className="glass-card">
                <div style={{ fontSize: 13, fontWeight: 600, color: '#94a3b8', marginBottom: 4 }}>{data.symbol}</div>
                <div style={{ fontSize: 36, fontWeight: 800, color: '#f1f5f9' }}>
                  ${formatPrice(data.current_price)}
                </div>
                <div style={{ marginTop: 12, display: 'flex', gap: 16 }}>
                  <div>
                    <div style={{ fontSize: 11, color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>Pred. Low</div>
                    <div style={{ fontSize: 14, fontWeight: 600, color: '#ef4444' }}>
                      ${formatPrice(data.predicted_low)}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 11, color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>Pred. High</div>
                    <div style={{ fontSize: 14, fontWeight: 600, color: '#10b981' }}>
                      ${formatPrice(data.predicted_high)}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div style={{ flex: 1.5 }}>
              <div className="glass-card" style={{ height: '100%', borderLeft: '4px solid #5e5ce6' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                  <span style={{ fontSize: 20 }}>🧠</span>
                  <span style={{ fontSize: 14, fontWeight: 800, color: '#5e5ce6', letterSpacing: '0.05em' }}>AI SMART ANALYST</span>
                </div>
                {aiLoading ? (
                  <div style={{ color: '#64748b', fontSize: 13 }}>Analyzing market patterns...</div>
                ) : (
                  <>
                    <div style={{ fontSize: 13, color: '#cbd5e1', lineHeight: 1.6, fontWeight: 500, whiteSpace: 'pre-wrap', marginBottom: 16 }}>
                      {aiAnalysis}
                    </div>
                    <button 
                      onClick={executeBotTrade} 
                      disabled={executing || aiLoading} 
                      className="btn btn-primary" 
                      style={{ width: '100%', background: 'linear-gradient(135deg, #5e5ce6 0%, #3434e6 100%)', border: 'none', fontWeight: 800, letterSpacing: '0.05em' }}
                    >
                      {executing ? 'EXECUTING...' : '🚀 EXECUTE AI BOT TRADE'}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 16, marginBottom: 24, alignItems: 'start' }}>
            <SignalBox signal={data.signal} confidence={data.confidence} />
            <div className="glass-card" style={{ display: 'flex', justifyContent: 'center' }}>
              <CountdownTimer key={refreshKey} seconds={30} onComplete={handleRefresh} />
            </div>
          </div>

          {/* Chart */}
          <div style={{ marginBottom: 24 }}>
            <PriceChart 
              prices={data.prices} 
              timestamps={data.timestamps} 
              entry={aiSignal?.entry}
              tp={aiSignal?.tp}
              sl={aiSignal?.sl}
            />
          </div>

          {/* Indicator Cards */}
          <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 12 }}>Technical Indicators</div>
          <div className="grid-3" style={{ marginBottom: 24 }}>
            {data.indicators?.map((ind, i) => (
              <IndicatorCard key={i} indicator={ind} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
