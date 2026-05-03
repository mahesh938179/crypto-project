import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { HiOutlineChartBar, HiOutlineStar, HiOutlineBriefcase, HiOutlineBell, HiOutlineLogout, HiOutlineMenu, HiOutlineX } from 'react-icons/hi';

const links = [
  { to: '/dashboard', label: 'Dashboard', icon: HiOutlineChartBar },
  { to: '/watchlist', label: 'Watchlist', icon: HiOutlineStar },
  { to: '/portfolio', label: 'Portfolio', icon: HiOutlineBriefcase },
  { to: '/alerts', label: 'Alerts', icon: HiOutlineBell },
];

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => { logout(); navigate('/login'); };

  if (!user) return null;

  return (
    <nav style={styles.nav}>
      <div style={styles.inner}>
        <div style={styles.brand}>
          <span style={styles.logo}>◈</span>
          <span style={styles.brandText}>CryptoPredictor</span>
        </div>
        <div style={{ ...styles.links, ...(mobileOpen ? styles.linksMobile : {}) }}>
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} onClick={() => setMobileOpen(false)}
              style={({ isActive }) => ({ ...styles.link, ...(isActive ? styles.linkActive : {}) })}>
              <Icon size={18} /> {label}
            </NavLink>
          ))}
        </div>
        <div style={styles.right}>
          <span style={styles.userName}>{user.name}</span>
          <button onClick={handleLogout} style={styles.logoutBtn}><HiOutlineLogout size={18} /></button>
          <button onClick={() => setMobileOpen(!mobileOpen)} style={styles.hamburger}>
            {mobileOpen ? <HiOutlineX size={22} /> : <HiOutlineMenu size={22} />}
          </button>
        </div>
      </div>
    </nav>
  );
}

const styles = {
  nav: {
    position: 'sticky', top: 0, zIndex: 100,
    background: 'rgba(10,14,23,0.85)', backdropFilter: 'blur(20px)',
    borderBottom: '1px solid rgba(255,255,255,0.06)',
  },
  inner: {
    maxWidth: 1280, margin: '0 auto', padding: '0 24px',
    display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 60,
  },
  brand: { display: 'flex', alignItems: 'center', gap: 10 },
  logo: { fontSize: 24, background: 'linear-gradient(135deg,#06b6d4,#8b5cf6)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' },
  brandText: { fontSize: 18, fontWeight: 700, color: '#f1f5f9' },
  links: { display: 'flex', gap: 4, alignItems: 'center' },
  linksMobile: { position: 'absolute', top: 60, left: 0, right: 0, flexDirection: 'column', background: 'rgba(10,14,23,0.95)', padding: 16, gap: 8, borderBottom: '1px solid rgba(255,255,255,0.06)' },
  link: {
    display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px',
    borderRadius: 10, fontSize: 14, fontWeight: 500, color: '#94a3b8',
    textDecoration: 'none', transition: 'all 0.2s',
  },
  linkActive: { background: 'rgba(6,182,212,0.1)', color: '#06b6d4' },
  right: { display: 'flex', alignItems: 'center', gap: 12 },
  userName: { fontSize: 13, color: '#94a3b8', fontWeight: 500 },
  logoutBtn: { background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', padding: 4, display: 'flex' },
  hamburger: { background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: 4, display: 'none' },
};

// Media query handled via CSS in index.css if needed; hamburger is hidden by default for desktop
