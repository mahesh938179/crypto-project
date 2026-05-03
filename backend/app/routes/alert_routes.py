"""Alert routes — setup Telegram alerts and check for triggered signals."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app.database import get_db
from app.models import User, Alert
from app.schemas import AlertSetup, AlertResponse
from app.dependencies import get_current_user
from app.predictor import get_prediction
from app.telegram_bot import send_telegram_message, format_signal_message

router = APIRouter(prefix="/alerts", tags=["Alerts"])


@router.post("/setup", response_model=List[AlertResponse], status_code=201)
def setup_alerts(
    payload: AlertSetup,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Save Telegram chat ID and coins to watch for signal alerts."""
    created_alerts = []

    for symbol in payload.symbols:
        symbol_upper = symbol.upper()
        if not symbol_upper.endswith("USDT"):
            symbol_upper = f"{symbol_upper}USDT"

        # Check if alert already exists
        existing = db.query(Alert).filter(
            Alert.user_id == user.id,
            Alert.symbol == symbol_upper,
        ).first()

        if existing:
            # Update existing
            existing.telegram_chat_id = payload.telegram_chat_id
            existing.is_active = True
            created_alerts.append(existing)
        else:
            # Create new
            alert = Alert(
                user_id=user.id,
                symbol=symbol_upper,
                telegram_chat_id=payload.telegram_chat_id,
                is_active=True,
            )
            db.add(alert)
            created_alerts.append(alert)

    db.commit()
    for a in created_alerts:
        db.refresh(a)

    return created_alerts


@router.get("/check")
async def check_alerts(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Check all active alerts for the user.
    If any coin has a BUY or SELL signal, send a Telegram notification.
    """
    alerts = db.query(Alert).filter(
        Alert.user_id == user.id,
        Alert.is_active == True,
    ).all()

    if not alerts:
        return {"message": "No active alerts", "triggered": []}

    triggered = []

    for alert in alerts:
        try:
            prediction = await get_prediction(alert.symbol)
            signal = prediction["signal"]

            if signal in ("BUY", "SELL"):
                message = format_signal_message(
                    symbol=alert.symbol,
                    signal=signal,
                    confidence=prediction["confidence"],
                    price=prediction["current_price"],
                )

                sent = await send_telegram_message(
                    chat_id=alert.telegram_chat_id,
                    message=message,
                )

                triggered.append({
                    "symbol": alert.symbol,
                    "signal": signal,
                    "confidence": prediction["confidence"],
                    "price": prediction["current_price"],
                    "telegram_sent": sent,
                })
        except Exception as e:
            triggered.append({
                "symbol": alert.symbol,
                "signal": "ERROR",
                "error": str(e),
                "telegram_sent": False,
            })

    return {
        "message": f"Checked {len(alerts)} alerts, {len(triggered)} triggered",
        "triggered": triggered,
    }


@router.get("", response_model=List[AlertResponse])
def get_alerts(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get all alerts for the current user."""
    return db.query(Alert).filter(Alert.user_id == user.id).all()


@router.delete("/{alert_id}", status_code=204)
def delete_alert(
    alert_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Delete an alert."""
    alert = db.query(Alert).filter(
        Alert.id == alert_id,
        Alert.user_id == user.id,
    ).first()

    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")

    db.delete(alert)
    db.commit()
