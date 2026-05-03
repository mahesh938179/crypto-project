"""Fetch market data from Binance and run predictions."""

import httpx
import pandas as pd
from app.indicators import run_all_indicators


BINANCE_BASE_URL = "https://api.binance.com"


async def fetch_binance_klines(
    symbol: str,
    interval: str = "1m",
    limit: int = 200,
) -> pd.DataFrame:
    """
    Fetch candlestick/kline data from Binance public API.

    Args:
        symbol: Trading pair (e.g., "BTCUSDT")
        interval: Candle interval (default "1m")
        limit: Number of candles to fetch (default 200)

    Returns:
        DataFrame with columns: timestamp, open, high, low, close, volume
    """
    url = f"{BINANCE_BASE_URL}/api/v3/klines"
    params = {
        "symbol": symbol.upper(),
        "interval": interval,
        "limit": limit,
    }

    async with httpx.AsyncClient(timeout=15.0) as client:
        response = await client.get(url, params=params)
        response.raise_for_status()
        data = response.json()

    df = pd.DataFrame(data, columns=[
        "timestamp", "open", "high", "low", "close", "volume",
        "close_time", "quote_volume", "trades",
        "taker_buy_base", "taker_buy_quote", "ignore",
    ])

    # Convert to numeric
    for col in ["open", "high", "low", "close", "volume"]:
        df[col] = pd.to_numeric(df[col], errors="coerce")

    df["timestamp"] = pd.to_numeric(df["timestamp"])

    return df[["timestamp", "open", "high", "low", "close", "volume"]]


async def get_prediction(symbol: str) -> dict:
    """
    Fetch Binance data and run all indicators for a given symbol.

    Returns prediction results including signal, confidence,
    predicted price range, all indicator details, and price history.
    """
    symbol_upper = symbol.upper()

    # Normalize: accept "BTC" or "BTCUSDT"
    if not symbol_upper.endswith("USDT"):
        symbol_upper = f"{symbol_upper}USDT"

    df = await fetch_binance_klines(symbol_upper)

    if df.empty or len(df) < 30:
        raise ValueError(f"Insufficient data for {symbol_upper}")

    result = run_all_indicators(df)

    current_price = float(df["close"].iloc[-1])

    # Prepare price history for charting (last 60 candles)
    chart_data = df.tail(60)
    prices = chart_data["close"].tolist()
    timestamps = chart_data["timestamp"].tolist()

    return {
        "symbol": symbol_upper,
        "current_price": current_price,
        "signal": result["signal"],
        "confidence": result["confidence"],
        "predicted_high": result["predicted_high"],
        "predicted_low": result["predicted_low"],
        "indicators": [
            {
                "name": ind.name,
                "value": ind.value,
                "signal": ind.signal,
                "description": ind.description,
            }
            for ind in result["indicators"]
        ],
        "prices": prices,
        "timestamps": timestamps,
    }


async def get_current_price(symbol: str) -> float | None:
    """Get current price for a symbol from Binance."""
    symbol_upper = symbol.upper()
    if not symbol_upper.endswith("USDT"):
        symbol_upper = f"{symbol_upper}USDT"

    url = f"{BINANCE_BASE_URL}/api/v3/ticker/price"
    params = {"symbol": symbol_upper}

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(url, params=params)
            response.raise_for_status()
            data = response.json()
            return float(data["price"])
    except Exception:
        return None
async def get_popular_symbols() -> list:
    """Fetch popular USDT symbols from Binance."""
    url = f"{BINANCE_BASE_URL}/api/v3/exchangeInfo"
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(url)
            response.raise_for_status()
            data = response.json()
            symbols = [
                s["symbol"] for s in data["symbols"] 
                if s["symbol"].endswith("USDT") and s["status"] == "TRADING"
            ]
            # Return only the top 100 symbols by filtering (or just all and let frontend handle)
            return sorted(symbols)
    except Exception:
        # Fallback to some popular coins if API fails
        return ["BTCUSDT", "ETHUSDT", "BNBUSDT", "SOLUSDT", "XRPUSDT", "ADAUSDT", "DOGEUSDT", "MATICUSDT", "LTCUSDT", "DOTUSDT"]
