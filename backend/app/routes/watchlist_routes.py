"""Watchlist routes — add, remove, and list saved coins."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from app.database import get_db
from app.models import User, Watchlist
from app.schemas import WatchlistItem, WatchlistWithSignal
from app.dependencies import get_current_user
from app.predictor import get_current_price, get_prediction

router = APIRouter(prefix="/watchlist", tags=["Watchlist"])


@router.get("", response_model=List[WatchlistWithSignal])
async def get_watchlist(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get all coins in the user's watchlist with current signals."""
    items = db.query(Watchlist).filter(Watchlist.user_id == user.id).all()

    results = []
    for item in items:
        try:
            prediction = await get_prediction(item.symbol)
            results.append(WatchlistWithSignal(
                id=item.id,
                symbol=item.symbol,
                added_at=item.added_at,
                current_price=prediction["current_price"],
                signal=prediction["signal"],
                confidence=prediction["confidence"],
            ))
        except Exception:
            results.append(WatchlistWithSignal(
                id=item.id,
                symbol=item.symbol,
                added_at=item.added_at,
                current_price=None,
                signal=None,
                confidence=None,
            ))

    return results


@router.post("/{symbol}", response_model=WatchlistItem, status_code=status.HTTP_201_CREATED)
def add_to_watchlist(
    symbol: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Add a coin to the user's watchlist."""
    symbol_upper = symbol.upper()
    if not symbol_upper.endswith("USDT"):
        symbol_upper = f"{symbol_upper}USDT"

    # Check if already in watchlist
    existing = db.query(Watchlist).filter(
        Watchlist.user_id == user.id,
        Watchlist.symbol == symbol_upper,
    ).first()

    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"{symbol_upper} already in watchlist",
        )

    item = Watchlist(user_id=user.id, symbol=symbol_upper)
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@router.delete("/{symbol}", status_code=status.HTTP_204_NO_CONTENT)
def remove_from_watchlist(
    symbol: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Remove a coin from the user's watchlist."""
    symbol_upper = symbol.upper()
    if not symbol_upper.endswith("USDT"):
        symbol_upper = f"{symbol_upper}USDT"

    item = db.query(Watchlist).filter(
        Watchlist.user_id == user.id,
        Watchlist.symbol == symbol_upper,
    ).first()

    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"{symbol_upper} not in watchlist",
        )

    db.delete(item)
    db.commit()
