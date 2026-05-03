const iconMap = {
  RSI: '📊', MACD: '📈', EMA: '〰️', 'Bollinger Bands': '📉', Momentum: '🚀', Volume: '📦',
};
const badgeClass = { BULLISH: 'badge-bullish', BEARISH: 'badge-bearish', NEUTRAL: 'badge-neutral' };

export default function IndicatorCard({ indicator }) {
  const { name, value, signal, description } = indicator;
  return (
    <div className="glass-card" style={{ animation: 'fadeIn 0.4s ease-out' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 20 }}>{iconMap[name] || '📊'}</span>
          <span style={{ fontSize: 14, fontWeight: 600 }}>{name}</span>
        </div>
        <span className={`badge ${badgeClass[signal] || 'badge-neutral'}`}>{signal}</span>
      </div>
      {value !== null && value !== undefined && (
        <div style={{ fontSize: 22, fontWeight: 700, marginBottom: 8 }}>
          {typeof value === 'number' ? value.toLocaleString(undefined, { maximumFractionDigits: 8 }) : value}
        </div>
      )}
      <div style={{ fontSize: 12, color: '#94a3b8', lineHeight: 1.5 }}>{description}</div>
    </div>
  );
}
