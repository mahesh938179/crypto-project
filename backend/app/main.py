"""FastAPI application entry point with CORS, routes, and DB init."""

from fastapi import FastAPI, Request
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from fastapi.middleware.cors import CORSMiddleware
import os
from app.config import get_settings
from app.database import engine, Base
from app.routes.auth_routes import router as auth_router
from app.routes.predict_routes import router as predict_router
from app.routes.watchlist_routes import router as watchlist_router
from app.routes.portfolio_routes import router as portfolio_router
from app.routes.alert_routes import router as alert_router
from app.routes.ai_routes import router as ai_router

settings = get_settings()

app = FastAPI(
    title="Crypto Price Predictor API",
    description="Technical analysis and price prediction for crypto assets",
    version="1.0.0",
)

# ─── CORS ───────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        settings.FRONTEND_URL,
        "http://localhost:5173",
        "http://localhost:3000",
        "https://*.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


import asyncio
from app.services.bot_service import monitor_bot_trades

# ─── Startup ────────────────────────────────────────────
@app.on_event("startup")
async def on_startup():
    """Create database tables and start bot on application startup."""
    Base.metadata.create_all(bind=engine)
    print("Database tables created / verified")
    
    # Start the automated trading bot in the background
    asyncio.create_task(monitor_bot_trades())


# ─── Routes ─────────────────────────────────────────────
app.include_router(auth_router)
app.include_router(predict_router)
app.include_router(watchlist_router)
app.include_router(portfolio_router)
app.include_router(ai_router)
app.include_router(alert_router)

# ─── Static Files (Frontend) ──────────────────────────────
# Path to the frontend's built files
FRONTEND_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "frontend", "dist")

if os.path.exists(FRONTEND_PATH):
    app.mount("/assets", StaticFiles(directory=os.path.join(FRONTEND_PATH, "assets")), name="static")

    @app.get("/{full_path:path}")
    async def serve_frontend(full_path: str):
        """Serve the React app for any path that isn't an API route."""
        # If the file exists in the dist folder, serve it
        file_path = os.path.join(FRONTEND_PATH, full_path)
        if os.path.isfile(file_path):
            return FileResponse(file_path)
        # Otherwise, serve index.html for React Router to handle
        return FileResponse(os.path.join(FRONTEND_PATH, "index.html"))
else:
    print(f"Warning: Frontend path {FRONTEND_PATH} not found. API-only mode.")


# ─── Health Check ────────────────────────────────────────
@app.get("/", tags=["Health"])
def health_check():
    """API health check endpoint."""
    return {
        "status": "healthy",
        "service": "Crypto Price Predictor API",
        "version": "1.0.0",
    }


@app.get("/health", tags=["Health"])
def health():
    """Health endpoint for Render deployment."""
    return {"status": "ok"}
