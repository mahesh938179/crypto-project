export default function SignalBox({ signal, confidence }) {
  const colors = { BUY: '#10b981', SELL: '#ef4444', HOLD: '#f59e0b' };
  const gradients = {
    BUY: 'linear-gradient(135deg,#10b981,#34d399)',
    SELL: 'linear-gradient(135deg,#ef4444,#f87171)',
    HOLD: 'linear-gradient(135deg,#f59e0b,#fbbf24)',
  };
  const glows = {
    BUY: '0 0 40px rgba(16,185,129,0.3)',
    SELL: '0 0 40px rgba(239,68,68,0.3)',
    HOLD: '0 0 40px rgba(245,158,11,0.2)',
  };
  const c = colors[signal] || '#64748b';
  return (
    <div style={{
      background: 'rgba(17,24,39,0.8)', backdropFilter: 'blur(20px)',
      border: `1px solid ${c}33`, borderRadius: 20, padding: 32,
      textAlign: 'center', boxShadow: glows[signal], animation: 'fadeIn 0.5s ease-out',
    }}>
      <div style={{ fontSize: 13, fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12 }}>Signal</div>
      <div style={{
        fontSize: 48, fontWeight: 800, background: gradients[signal] || c,
        WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', lineHeight: 1.1,
      }}>{signal || '—'}</div>
      <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
        <div style={{ width: '100%', maxWidth: 200, height: 6, background: 'rgba(255,255,255,0.06)', borderRadius: 3 }}>
          <div style={{ width: `${confidence || 0}%`, height: '100%', background: gradients[signal], borderRadius: 3, transition: 'width 0.5s' }} />
        </div>
        <span style={{ fontSize: 14, fontWeight: 700, color: c }}>{confidence?.toFixed(1) || 0}%</span>
      </div>
      <div style={{ fontSize: 12, color: '#64748b', marginTop: 8 }}>Confidence Score</div>
    </div>
  );
}
