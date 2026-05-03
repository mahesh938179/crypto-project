"""Portfolio routes — log trades and view history with P&L."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session
from typing import List
from collections import defaultdict
from app.database import get_db
from app.models import User, Trade, TradeType
from app.schemas import TradeCreate, TradeResponse, PortfolioSummary, TradeTypeEnum
from app.dependencies import get_current_user
from app.predictor import get_current_price

router = APIRouter(prefix="/portfolio", tags=["Portfolio"])


@router.get("", response_model=PortfolioSummary)
async def get_portfolio(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get advanced portfolio summary with analytics."""
    trades = (
        db.query(Trade)
        .filter(Trade.user_id == user.id)
        .order_by(Trade.date.desc())
        .all()
    )

    coin_data = defaultdict(lambda: {
        "amount": 0.0,
        "total_cost": 0.0,
        "realized_pnl": 0.0,
    })

    for t in trades:
        cd = coin_data[t.symbol]
        if t.type == TradeType.BUY:
            cd["amount"] += t.amount
            cd["total_cost"] += t.amount * t.price
        else:
            if cd["amount"] > 0:
                avg_buy_price = cd["total_cost"] / cd["amount"]
                cd["realized_pnl"] += (t.price - avg_buy_price) * t.amount
                cd["amount"] -= t.amount
                cd["total_cost"] -= t.amount * avg_buy_price

    # Fetch active positions from the monitored positions table
    from app.models import Position
    active_positions = db.query(Position).filter(Position.user_id == user.id).all()
    
    positions = []
    total_assets_value = 0.0
    best_pnl = -float("inf")
    worst_pnl = float("inf")
    best_sym = None
    worst_sym = None

    for pos in active_positions:
        current_price = await get_current_price(pos.symbol)
        avg_buy_price = pos.avg_price
        unrealized_pnl = (current_price - avg_buy_price) * pos.amount if current_price else 0
        pnl_pct = ((current_price - avg_buy_price) / avg_buy_price * 100) if avg_buy_price > 0 and current_price else 0
        value = current_price * pos.amount if current_price else 0
        
        total_assets_value += value
        
        if pnl_pct > best_pnl:
            best_pnl = pnl_pct
            best_sym = pos.symbol
        if pnl_pct < worst_pnl:
            worst_pnl = pnl_pct
            worst_sym = pos.symbol

        positions.append({
            "symbol": pos.symbol,
            "amount": round(pos.amount, 8),
            "avg_buy_price": round(avg_buy_price, 8),
            "current_price": current_price,
            "unrealized_pnl": round(unrealized_pnl, 2),
            "realized_pnl": 0.0, # Active positions don't have realized P&L until closed
            "pnl_percent": round(pnl_pct, 2),
            "value": round(value, 2),
            "take_profit": pos.take_profit,
            "stop_loss": pos.stop_loss,
            "is_bot_controlled": pos.is_bot_controlled
        })

    total_value = user.virtual_balance + total_assets_value
    allocation = []
    if total_value > 0:
        for pos in positions:
            allocation.append({
                "symbol": pos["symbol"],
                "percentage": round((pos["value"] / total_value) * 100, 2)
            })
        allocation.append({
            "symbol": "USDT",
            "percentage": round((user.virtual_balance / total_value) * 100, 2)
        })

    total_pnl_pct = ((total_value - 100000) / 100000) * 100

    return {
        "cash_balance": round(user.virtual_balance, 2),
        "total_assets_value": round(total_assets_value, 2),
        "total_value": round(total_value, 2),
        "total_pnl_percent": round(total_pnl_pct, 2),
        "best_performer": best_sym,
        "worst_performer": worst_sym,
        "allocation": allocation,
        "positions": positions,
        "trades": [TradeResponse.model_validate(t) for t in trades],
    }


@router.post("/close/{symbol}", status_code=status.HTTP_200_OK)
async def close_position(
    symbol: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Close an active position manually at current market price."""
    from app.models import Position
    pos = db.query(Position).filter(Position.user_id == user.id, Position.symbol == symbol).first()
    if not pos:
        raise HTTPException(status_code=404, detail="Position not found")
    
    current_price = await get_current_price(symbol)
    if not current_price:
        raise HTTPException(status_code=400, detail="Could not fetch current price for closing")
        
    # Calculate settlement
    total_received = current_price * pos.amount
    user.virtual_balance += total_received
    
    # Log the SELL trade in history
    trade = Trade(
        user_id=user.id,
        symbol=symbol,
        type=TradeType.SELL,
        price=current_price,
        amount=pos.amount,
        notes="Manually closed position"
    )
    db.add(trade)
    
    # Remove from active positions
    db.delete(pos)
    db.commit()
    
    return {"message": f"Closed {symbol} at ${current_price}", "received": total_received}


@router.delete("/trade/{trade_id}", status_code=status.HTTP_200_OK)
def delete_trade(
    trade_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Delete a trade and revert balance."""
    trade = db.query(Trade).filter(Trade.id == trade_id, Trade.user_id == user.id).first()
    if not trade:
        raise HTTPException(status_code=404, detail="Trade not found")
    
    # Revert balance
    total_cost = trade.price * trade.amount
    if trade.type == TradeType.BUY:
        user.virtual_balance += total_cost
    else:
        user.virtual_balance -= total_cost
        
    db.delete(trade)
    db.commit()
    return {"message": "Trade deleted"}


@router.post("/trade", response_model=TradeResponse, status_code=status.HTTP_201_CREATED)
async def create_trade(
    payload: TradeCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Log a trade with paper money validation."""
    symbol_upper = payload.symbol.upper()
    if not symbol_upper.endswith("USDT"):
        symbol_upper = f"{symbol_upper}USDT"

    total_cost = payload.price * payload.amount

    if payload.type == TradeTypeEnum.BUY:
        if user.virtual_balance < total_cost:
            raise HTTPException(
                status_code=400,
                detail=f"Insufficient virtual balance. Required: ${total_cost:.2f}, Available: ${user.virtual_balance:.2f}"
            )
        user.virtual_balance -= total_cost
    else:
        # Check if user has enough of the coin to sell
        trades = db.query(Trade).filter(Trade.user_id == user.id, Trade.symbol == symbol_upper).all()
        owned = sum(t.amount if t.type == TradeType.BUY else -t.amount for t in trades)
        if owned < payload.amount:
            raise HTTPException(
                status_code=400,
                detail=f"Insufficient {symbol_upper} to sell. Owned: {owned:.6f}, Requested: {payload.amount:.6f}"
            )
        user.virtual_balance += total_cost

    trade = Trade(
        user_id=user.id,
        symbol=symbol_upper,
        type=payload.type,
        price=payload.price,
        amount=payload.amount,
        take_profit=payload.take_profit,
        stop_loss=payload.stop_loss,
        date=payload.date or func.now(),
        notes=payload.notes,
    )
    db.add(trade)

    # Always create/update a Position for BUY trades so they show in the portfolio
    if payload.type == TradeTypeEnum.BUY:
        from app.models import Position
        position = Position(
            user_id=user.id,
            symbol=symbol_upper,
            avg_price=payload.price,
            amount=payload.amount,
            take_profit=payload.take_profit,
            stop_loss=payload.stop_loss,
            is_bot_controlled=payload.is_bot_trade
        )
        db.add(position)

    db.commit()
    db.refresh(trade)
    return trade


@router.post("/reset", status_code=status.HTTP_200_OK)
def reset_portfolio(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Reset virtual balance and delete all trades."""
    db.query(Trade).filter(Trade.user_id == user.id).delete()
    user.virtual_balance = 100000.0
    db.commit()
    return {"message": "Portfolio reset successfully"}
