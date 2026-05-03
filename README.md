# CryptoPredictor 🚀

A fullstack crypto price prediction platform with real-time technical analysis, trade signals, and Telegram alerts.

## Features

- **Dashboard** — Search any coin, get live BUY/SELL/HOLD signals with confidence %
- **6 Technical Indicators** — RSI, MACD, EMA crossover, Bollinger Bands, Momentum, Volume
- **Live Charts** — Real-time price chart with auto-refresh every 30 seconds
- **Watchlist** — Save and track your favorite coins
- **Portfolio** — Log trades, view history, track P&L per coin
- **Telegram Alerts** — Get notified when signals change

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Python FastAPI |
| Frontend | React (Vite) |
| Database | PostgreSQL + SQLAlchemy |
| Auth | JWT (bcrypt + python-jose) |
| Indicators | pandas-ta |
| Data Source | Binance Public API |
| Alerts | Telegram Bot API |

## Quick Start (Docker)

```bash
# 1. Clone the repo
git clone <your-repo-url>
cd cryptoproj

# 2. Start backend + database
docker-compose up --build -d

# 3. Start frontend
cd frontend
npm install
npm run dev
```

Backend runs at `http://localhost:8000` — Frontend at `http://localhost:5173`

## Quick Start (Manual)

### Prerequisites
- Python 3.11+
- Node.js 18+
- PostgreSQL 15+

### Backend Setup

```bash
cd backend

# Create virtual environment
python -m venv venv
venv\Scripts\activate  # Windows
# source venv/bin/activate  # Linux/Mac

# Install dependencies
pip install -r requirements.txt

# Setup PostgreSQL database
# Create database 'crypto_predictor' with user 'crypto_user'

# Copy and edit environment variables
copy .env.example .env
# Edit .env with your DATABASE_URL

# Run the server
uvicorn app.main:app --reload --port 8000
```

### Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://crypto_user:crypto_pass@localhost:5432/crypto_predictor` |
| `SECRET_KEY` | JWT signing secret (change in production!) | `dev-secret-key...` |
| `TELEGRAM_BOT_TOKEN` | Telegram bot token from @BotFather | (empty) |
| `FRONTEND_URL` | Frontend URL for CORS | `http://localhost:5173` |

## API Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/auth/register` | No | Register new user |
| POST | `/auth/login` | No | Login, get JWT |
| GET | `/predict/{symbol}` | No | Get signal + indicators |
| GET | `/watchlist` | JWT | Get watchlist |
| POST | `/watchlist/{symbol}` | JWT | Add to watchlist |
| DELETE | `/watchlist/{symbol}` | JWT | Remove from watchlist |
| GET | `/portfolio` | JWT | Get trades + P&L |
| POST | `/portfolio/trade` | JWT | Log a trade |
| POST | `/alerts/setup` | JWT | Configure Telegram alerts |
| GET | `/alerts/check` | JWT | Check and send alerts |

## Deployment

### Backend → Render.com
1. Push code to GitHub
2. Connect repo on Render
3. Render uses `render.yaml` to auto-configure
4. Set environment variables in Render dashboard

### Frontend → Vercel
1. Push code to GitHub
2. Import project on Vercel
3. Set root directory to `frontend`
4. Set `VITE_API_URL` env var to your Render backend URL

## Telegram Alerts Setup

1. Create a bot via [@BotFather](https://t.me/BotFather) on Telegram
2. Copy the bot token to `TELEGRAM_BOT_TOKEN` in `.env`
3. Message [@userinfobot](https://t.me/userinfobot) to get your chat ID
4. Enter your chat ID in the Alerts page
5. Select coins to watch — you'll get notified on BUY/SELL signals
