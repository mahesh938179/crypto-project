"""Pydantic schemas for request/response validation."""

from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List
from datetime import datetime
from enum import Enum


# ─── Auth ───────────────────────────────────────────────

class UserRegister(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_name: str
    user_email: str


class UserResponse(BaseModel):
    id: int
    name: str
    email: str
    virtual_balance: float
    created_at: datetime

    class Config:
        from_attributes = True


# ─── Prediction ─────────────────────────────────────────

class IndicatorDetail(BaseModel):
    name: str
    value: Optional[float] = None
    signal: str  # "BULLISH", "BEARISH", "NEUTRAL"
    description: str


class PredictionResponse(BaseModel):
    symbol: str
    current_price: float
    signal: str  # "BUY", "SELL", "HOLD"
    confidence: float
    predicted_high: float
    predicted_low: float
    indicators: List[IndicatorDetail]
    prices: List[float]
    timestamps: List[int]


# ─── Watchlist ──────────────────────────────────────────

class WatchlistItem(BaseModel):
    id: int
    symbol: str
    added_at: datetime

    class Config:
        from_attributes = True


class WatchlistWithSignal(BaseModel):
    id: int
    symbol: str
    added_at: datetime
    current_price: Optional[float] = None
    signal: Optional[str] = None
    confidence: Optional[float] = None


# ─── Portfolio ──────────────────────────────────────────

class TradeTypeEnum(str, Enum):
    BUY = "BUY"
    SELL = "SELL"


class TradeCreate(BaseModel):
    symbol: str = Field(..., min_length=1, max_length=20)
    type: TradeTypeEnum
    price: float = Field(..., gt=0)
    amount: float = Field(..., gt=0)
    date: Optional[datetime] = None
    notes: Optional[str] = Field(None, max_length=500)
    # Bot fields
    take_profit: Optional[float] = None
    stop_loss: Optional[float] = None
    is_bot_trade: bool = False


class TradeResponse(BaseModel):
    id: int
    symbol: str
    type: str
    price: float
    amount: float
    date: datetime
    notes: Optional[str] = None
    take_profit: Optional[float] = None
    stop_loss: Optional[float] = None

    class Config:
        from_attributes = True


class PortfolioPosition(BaseModel):
    symbol: str
    amount: float
    avg_buy_price: float
    current_price: Optional[float] = None
    unrealized_pnl: float
    realized_pnl: float
    pnl_percent: float
    value: float


class AllocationData(BaseModel):
    symbol: str
    percentage: float


class PortfolioSummary(BaseModel):
    cash_balance: float
    total_assets_value: float
    total_value: float
    total_pnl_percent: float
    best_performer: Optional[str] = None
    worst_performer: Optional[str] = None
    allocation: List[AllocationData]
    positions: List[PortfolioPosition]
    trades: List[TradeResponse]


# ─── Alerts ─────────────────────────────────────────────

class AlertSetup(BaseModel):
    telegram_chat_id: str = Field(..., min_length=1)
    symbols: List[str] = Field(..., min_items=1)


class AlertResponse(BaseModel):
    id: int
    symbol: str
    telegram_chat_id: str
    is_active: bool

    class Config:
        from_attributes = True
