import { useState, useEffect, useCallback } from 'react';

export default function CountdownTimer({ seconds = 30, onComplete }) {
  const [remaining, setRemaining] = useState(seconds);

  useEffect(() => {
    setRemaining(seconds);
  }, [seconds]);

  useEffect(() => {
    if (remaining <= 0) { onComplete?.(); return; }
    const timer = setTimeout(() => setRemaining((r) => r - 1), 1000);
    return () => clearTimeout(timer);
  }, [remaining, onComplete]);

  const pct = (remaining / seconds) * 100;
  const r = 40, circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;
  const color = remaining > 10 ? '#06b6d4' : remaining > 5 ? '#f59e0b' : '#ef4444';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      <svg width="100" height="100" viewBox="0 0 100 100">
        <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="4" />
        <circle cx="50" cy="50" r={r} fill="none" stroke={color} strokeWidth="4"
          strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={offset}
          transform="rotate(-90 50 50)" style={{ transition: 'stroke-dashoffset 1s linear, stroke 0.3s' }} />
        <text x="50" y="50" textAnchor="middle" dy="6" fill="#f1f5f9"
          fontSize="22" fontWeight="700" fontFamily="Inter">{remaining}</text>
      </svg>
      <span style={{ fontSize: 11, color: '#64748b', fontWeight: 500 }}>Auto-refresh</span>
    </div>
  );
}
