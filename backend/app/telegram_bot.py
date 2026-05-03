"""Telegram Bot integration for sending alert messages."""

import httpx
from app.config import get_settings


TELEGRAM_API_URL = "https://api.telegram.org"


async def send_telegram_message(
    chat_id: str,
    message: str,
    bot_token: str | None = None,
) -> bool:
    """
    Send a message to a Telegram chat using the Bot API.

    Args:
        chat_id: Telegram chat ID
        message: Message text (supports HTML formatting)
        bot_token: Optional override for bot token

    Returns:
        True if sent successfully, False otherwise
    """
    token = bot_token or get_settings().TELEGRAM_BOT_TOKEN

    if not token:
        print("WARNING: No Telegram bot token configured")
        return False

    url = f"{TELEGRAM_API_URL}/bot{token}/sendMessage"
    payload = {
        "chat_id": chat_id,
        "text": message,
        "parse_mode": "HTML",
    }

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.post(url, json=payload)
            response.raise_for_status()
            return True
    except Exception as e:
        print(f"Telegram send error: {e}")
        return False


def format_signal_message(
    symbol: str,
    signal: str,
    confidence: float,
    price: float,
) -> str:
    """Format a signal alert message for Telegram."""
    emoji = "🟢" if signal == "BUY" else "🔴" if signal == "SELL" else "🟡"

    return (
        f"{emoji} <b>SIGNAL: {symbol}</b>\n"
        f"━━━━━━━━━━━━━━━━━━\n"
        f"📊 Signal: <b>{signal}</b>\n"
        f"🎯 Confidence: <b>{confidence}%</b>\n"
        f"💰 Price: <b>${price:,.2f}</b>\n"
        f"━━━━━━━━━━━━━━━━━━\n"
        f"🤖 CryptoPredictor Alert"
    )
