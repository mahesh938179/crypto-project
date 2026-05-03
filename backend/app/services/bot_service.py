import asyncio
from sqlalchemy.orm import Session
from app.database import SessionLocal
from app.models import Position, Trade, User, TradeType
from app.predictor import get_current_price
from sqlalchemy.sql import func

async def monitor_bot_trades():
    """
    Background task that monitors active positions.
    Closes positions if Take Profit, Stop Loss, or Liquidation levels are hit.
    """
    while True:
        db = SessionLocal()
        try:
            active_positions = db.query(Position).all()
            for pos in active_positions:
                current_price = await get_current_price(pos.symbol)
                if not current_price:
                    continue

                close_reason = None
                
                # Check Take Profit
                if pos.take_profit and current_price >= pos.take_profit:
                    close_reason = "TAKE PROFIT HIT"
                
                # Check Stop Loss
                elif pos.stop_loss and current_price <= pos.stop_loss:
                    close_reason = "STOP LOSS HIT"
                
                # Check Liquidation (Simplified for paper trading: 90% loss of initial value)
                # In a real perp app, this would be based on maintenance margin
                liquidation_threshold = pos.avg_price * 0.1
                if current_price <= liquidation_threshold:
                    close_reason = "LIQUIDATED"

                if close_reason:
                    print(f"BOT: Closing {pos.symbol} for {pos.user_id}. Reason: {close_reason}")
                    
                    # Close position
                    user = db.query(User).filter(User.id == pos.user_id).first()
                    trade_total = current_price * pos.amount
                    
                    # Update balance
                    user.virtual_balance += trade_total
                    
                    # Log as a SELL trade
                    new_trade = Trade(
                        user_id=pos.user_id,
                        symbol=pos.symbol,
                        type=TradeType.SELL,
                        price=current_price,
                        amount=pos.amount,
                        notes=f"Auto-closed by AI Bot: {close_reason}"
                    )
                    db.add(new_trade)
                    
                    # Delete the position
                    db.delete(pos)
                    db.commit()
                    
        except Exception as e:
            print(f"BOT ERROR: {e}")
            db.rollback()
        finally:
            db.close()
            
        # Check every 10 seconds
        await asyncio.sleep(10)
