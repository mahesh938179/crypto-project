from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User
from app.dependencies import get_current_user
from app.ai_engine import get_ai_market_insight, get_portfolio_advisor
from app.predictor import get_current_price, fetch_binance_klines
from app.indicators import run_all_indicators
import pandas as pd

router = APIRouter(prefix="/ai", tags=["AI Integration"])

@router.get("/analyze/{symbol}")
async def analyze_coin(symbol: str, user: User = Depends(get_current_user)):
    """Get AI-powered technical analysis for a specific coin."""
    symbol_upper = symbol.upper()
    if not symbol_upper.endswith("USDT"):
        symbol_upper = f"{symbol_upper}USDT"
        
    df = await fetch_binance_klines(symbol_upper)
    if df is None or df.empty:
        raise HTTPException(status_code=404, detail="Symbol data not found")
        
    indicators = run_all_indicators(df)
    indicators['current_price'] = await get_current_price(symbol_upper)
    indicators['symbol'] = symbol_upper
    
    analysis = await get_ai_market_insight(symbol_upper, indicators)
    return {"analysis": analysis}

@router.get("/portfolio-check")
async def check_portfolio(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Get AI advice for the user's current portfolio."""
    # We'll reuse the logic from portfolio_routes.py by importing its calculation logic
    # but for now we'll just mock a quick summary to avoid dependency circularity
    # In a real app, I'd move the calculation logic to a service layer.
    from app.routes.portfolio_routes import get_portfolio
    
    portfolio_data = await get_portfolio(user, db)
    advice = await get_portfolio_advisor(portfolio_data)
    
    return {"advice": advice}
