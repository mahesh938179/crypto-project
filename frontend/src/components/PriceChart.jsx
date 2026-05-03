import { useRef, useEffect } from 'react';
import { Chart as ChartJS, LineElement, PointElement, LinearScale, CategoryScale, Filler, Tooltip } from 'chart.js';
import { Line } from 'react-chartjs-2';

ChartJS.register(LineElement, PointElement, LinearScale, CategoryScale, Filler, Tooltip);

export default function PriceChart({ prices, timestamps, entry, tp, sl }) {
  const chartRef = useRef(null);

  if (!prices || prices.length === 0) {
    return <div className="glass-card" style={{ textAlign: 'center', padding: 40, color: '#64748b' }}>No chart data</div>;
  }

  const labels = timestamps?.map((t) => {
    const d = new Date(t);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }) || prices.map((_, i) => i);

  const datasets = [
    {
      label: 'Price',
      data: prices,
      borderColor: '#06b6d4',
      borderWidth: 2,
      pointRadius: 0,
      pointHoverRadius: 4,
      tension: 0.3,
      fill: true,
      backgroundColor: (ctx) => {
        const chart = ctx.chart;
        const { ctx: c, chartArea } = chart;
        if (!chartArea) return 'transparent';
        const g = c.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
        g.addColorStop(0, 'rgba(6,182,212,0.15)');
        g.addColorStop(1, 'rgba(6,182,212,0)');
        return g;
      },
    }
  ];

  // Add Entry Line
  if (entry) {
    datasets.push({
      label: 'Entry',
      data: Array(prices.length).fill(entry),
      borderColor: '#5e5ce6',
      borderWidth: 1,
      borderDash: [5, 5],
      pointRadius: 0,
      fill: false,
    });
  }

  // Add Take Profit Line
  if (tp) {
    datasets.push({
      label: 'TP',
      data: Array(prices.length).fill(tp),
      borderColor: '#10b981',
      borderWidth: 1,
      borderDash: [5, 5],
      pointRadius: 0,
      fill: false,
    });
  }

  // Add Stop Loss Line
  if (sl) {
    datasets.push({
      label: 'SL',
      data: Array(prices.length).fill(sl),
      borderColor: '#ef4444',
      borderWidth: 1,
      borderDash: [5, 5],
      pointRadius: 0,
      fill: false,
    });
  }

  const data = { labels, datasets };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { intersect: false, mode: 'index' },
    plugins: {
      tooltip: {
        backgroundColor: 'rgba(17,24,39,0.95)',
        titleColor: '#f1f5f9',
        bodyColor: '#94a3b8',
        borderColor: 'rgba(255,255,255,0.1)',
        borderWidth: 1,
        padding: 12,
        displayColors: false,
        callbacks: { label: (ctx) => `$${ctx.parsed.y.toLocaleString()}` },
      },
    },
    scales: {
      x: { display: true, grid: { color: 'rgba(255,255,255,0.03)' }, ticks: { color: '#64748b', maxRotation: 0, maxTicksLimit: 8, font: { size: 10 } } },
      y: { display: true, grid: { color: 'rgba(255,255,255,0.03)' }, ticks: { color: '#64748b', font: { size: 10 }, callback: (v) => '$' + v.toLocaleString() } },
    },
  };

  return (
    <div className="glass-card" style={{ padding: 16 }}>
      <div style={{ fontSize: 13, fontWeight: 600, color: '#94a3b8', marginBottom: 12 }}>PRICE CHART (1m candles)</div>
      <div style={{ height: 280 }}>
        <Line ref={chartRef} data={data} options={options} />
      </div>
    </div>
  );
}
