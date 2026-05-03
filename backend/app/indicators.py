"""Technical indicator calculations using plain pandas.

Removes dependency on external TA libraries to ensure maximum compatibility.
Computes RSI, MACD, EMA crossover, Bollinger Bands, Momentum,
and Volume trend, then combines into a weighted BUY/SELL/HOLD signal.
"""

import pandas as pd
import numpy as np
from dataclasses import dataclass
from typing import List, Tuple


@dataclass
class IndicatorResult:
    """Result from a single indicator calculation."""
    name: str
    value: float | None
    signal: str  # "BULLISH", "BEARISH", "NEUTRAL"
    score: float  # -1 to +1
    description: str


# Weights for composite signal
WEIGHTS = {
    "RSI": 0.25,
    "MACD": 0.25,
    "EMA": 0.20,
    "Bollinger Bands": 0.15,
    "Momentum": 0.10,
    "Volume": 0.05,
}


def calculate_rsi(df: pd.DataFrame, period: int = 14) -> IndicatorResult:
    """RSI 14 — oversold <35 (bullish), overbought >65 (bearish)."""
    close = df["close"]
    delta = close.diff()
    gain = (delta.where(delta > 0, 0)).rolling(window=period).mean()
    loss = (-delta.where(delta < 0, 0)).rolling(window=period).mean()

    rs = gain / loss
    rsi = 100 - (100 / (1 + rs))

    if rsi.empty or pd.isna(rsi.iloc[-1]):
        return IndicatorResult("RSI", None, "NEUTRAL", 0.0, "Insufficient data")

    current_rsi = float(rsi.iloc[-1])

    if current_rsi < 35:
        signal = "BULLISH"
        score = min(1.0, (35 - current_rsi) / 35)
        desc = f"RSI {current_rsi:.1f} — Oversold zone, potential reversal up"
    elif current_rsi > 65:
        signal = "BEARISH"
        score = -min(1.0, (current_rsi - 65) / 35)
        desc = f"RSI {current_rsi:.1f} — Overbought zone, potential reversal down"
    else:
        signal = "NEUTRAL"
        score = 0.0
        desc = f"RSI {current_rsi:.1f} — Neutral zone"

    return IndicatorResult("RSI", round(current_rsi, 2), signal, score, desc)


def calculate_macd(df: pd.DataFrame) -> IndicatorResult:
    """MACD 12/26/9 — bullish/bearish crossover detection."""
    close = df["close"]
    exp1 = close.ewm(span=12, adjust=False).mean()
    exp2 = close.ewm(span=26, adjust=False).mean()
    macd = exp1 - exp2
    signal_line = macd.ewm(span=9, adjust=False).mean()
    histogram = macd - signal_line

    if histogram.empty or pd.isna(histogram.iloc[-1]):
        return IndicatorResult("MACD", None, "NEUTRAL", 0.0, "Insufficient data")

    current_hist = float(histogram.iloc[-1])
    prev_hist = float(histogram.iloc[-2]) if len(histogram) > 1 else 0

    if current_hist > 0 and prev_hist <= 0:
        signal = "BULLISH"
        score = 0.8
        desc = "MACD bullish crossover detected"
    elif current_hist < 0 and prev_hist >= 0:
        signal = "BEARISH"
        score = -0.8
        desc = "MACD bearish crossover detected"
    elif current_hist > 0:
        signal = "BULLISH"
        score = 0.4
        desc = f"MACD histogram positive ({current_hist:.8f})"
    elif current_hist < 0:
        signal = "BEARISH"
        score = -0.4
        desc = f"MACD histogram negative ({current_hist:.8f})"
    else:
        signal = "NEUTRAL"
        score = 0.0
        desc = "MACD flat"

    return IndicatorResult("MACD", round(current_hist, 10), signal, score, desc)


def calculate_ema_cross(df: pd.DataFrame) -> IndicatorResult:
    """EMA 9 vs EMA 21 — golden cross (bullish) / death cross (bearish)."""
    close = df["close"]
    ema9 = close.ewm(span=9, adjust=False).mean()
    ema21 = close.ewm(span=21, adjust=False).mean()

    if ema9.empty or ema21.empty or pd.isna(ema9.iloc[-1]) or pd.isna(ema21.iloc[-1]):
        return IndicatorResult("EMA", None, "NEUTRAL", 0.0, "Insufficient data")

    current_ema9 = float(ema9.iloc[-1])
    current_ema21 = float(ema21.iloc[-1])
    prev_ema9 = float(ema9.iloc[-2]) if len(ema9) > 1 else current_ema9
    prev_ema21 = float(ema21.iloc[-2]) if len(ema21) > 1 else current_ema21

    diff_pct = ((current_ema9 - current_ema21) / current_ema21) * 100

    if current_ema9 > current_ema21 and prev_ema9 <= prev_ema21:
        signal = "BULLISH"
        score = 0.9
        desc = f"EMA golden cross! EMA9 ({current_ema9:.8f}) > EMA21 ({current_ema21:.8f})"
    elif current_ema9 < current_ema21 and prev_ema9 >= prev_ema21:
        signal = "BEARISH"
        score = -0.9
        desc = f"EMA death cross! EMA9 ({current_ema9:.8f}) < EMA21 ({current_ema21:.8f})"
    elif current_ema9 > current_ema21:
        signal = "BULLISH"
        score = 0.5
        desc = f"EMA9 above EMA21 by {diff_pct:.3f}%"
    elif current_ema9 < current_ema21:
        signal = "BEARISH"
        score = -0.5
        desc = f"EMA9 below EMA21 by {abs(diff_pct):.3f}%"
    else:
        signal = "NEUTRAL"
        score = 0.0
        desc = "EMAs converged"

    return IndicatorResult("EMA", round(diff_pct, 4), signal, score, desc)


def calculate_bollinger(df: pd.DataFrame) -> IndicatorResult:
    """Bollinger Bands 20/2 — price outside bands signals reversal."""
    close = df["close"]
    sma = close.rolling(window=20).mean()
    std = close.rolling(window=20).std()
    upper = sma + (std * 2)
    lower = sma - (std * 2)

    if lower.empty or pd.isna(lower.iloc[-1]) or pd.isna(upper.iloc[-1]):
        return IndicatorResult("Bollinger Bands", None, "NEUTRAL", 0.0, "Insufficient data")

    current_price = float(close.iloc[-1])
    curr_upper = float(upper.iloc[-1])
    curr_lower = float(lower.iloc[-1])
    bandwidth = curr_upper - curr_lower

    if bandwidth == 0:
        return IndicatorResult("Bollinger Bands", 0.5, "NEUTRAL", 0.0, "Zero bandwidth")

    position = (current_price - curr_lower) / bandwidth

    if current_price < curr_lower:
        signal = "BULLISH"
        score = 0.8
        desc = f"Price ${current_price:.8f} below lower band ${curr_lower:.8f}"
    elif current_price > curr_upper:
        signal = "BEARISH"
        score = -0.8
        desc = f"Price ${current_price:.8f} above upper band ${curr_upper:.8f}"
    elif position < 0.3:
        signal = "BULLISH"
        score = 0.3
        desc = f"Price near lower band ({position:.0%} position)"
    elif position > 0.7:
        signal = "BEARISH"
        score = -0.3
        desc = f"Price near upper band ({position:.0%} position)"
    else:
        signal = "NEUTRAL"
        score = 0.0
        desc = f"Price within bands ({position:.0%} position)"

    return IndicatorResult("Bollinger Bands", round(position, 4), signal, score, desc)


def calculate_momentum(df: pd.DataFrame, period: int = 10) -> IndicatorResult:
    """Momentum 10 period — positive = bullish, negative = bearish."""
    close = df["close"]
    mom = close.diff(periods=period)

    if mom.empty or pd.isna(mom.iloc[-1]):
        return IndicatorResult("Momentum", None, "NEUTRAL", 0.0, "Insufficient data")

    current_mom = float(mom.iloc[-1])
    current_price = float(close.iloc[-1])
    mom_pct = (current_mom / current_price) * 100

    if mom_pct > 0.5:
        signal = "BULLISH"
        score = 0.7
        desc = f"Strong positive momentum: {mom_pct:.2f}%"
    elif mom_pct > 0:
        signal = "BULLISH"
        score = 0.3
        desc = f"Slight positive momentum: {mom_pct:.2f}%"
    elif mom_pct < -0.5:
        signal = "BEARISH"
        score = -0.7
        desc = f"Strong negative momentum: {mom_pct:.2f}%"
    elif mom_pct < 0:
        signal = "BEARISH"
        score = -0.3
        desc = f"Slight negative momentum: {mom_pct:.2f}%"
    else:
        signal = "NEUTRAL"
        score = 0.0
        desc = "No momentum"

    return IndicatorResult("Momentum", round(current_mom, 10), signal, score, desc)


def calculate_volume_trend(df: pd.DataFrame) -> IndicatorResult:
    """Volume trend — 5-period avg vs 20-period avg."""
    if "volume" not in df.columns:
        return IndicatorResult("Volume", None, "NEUTRAL", 0.0, "No volume data")

    vol = df["volume"]
    vol_sma5 = vol.rolling(window=5).mean()
    vol_sma20 = vol.rolling(window=20).mean()

    if vol_sma20.empty or pd.isna(vol_sma20.iloc[-1]):
        return IndicatorResult("Volume", None, "NEUTRAL", 0.0, "Insufficient data")

    current_5 = float(vol_sma5.iloc[-1])
    current_20 = float(vol_sma20.iloc[-1])

    if current_20 == 0:
        return IndicatorResult("Volume", 0.0, "NEUTRAL", 0.0, "No volume")

    ratio = current_5 / current_20
    price_change = float(df["close"].iloc[-1]) - float(df["close"].iloc[-5])

    if ratio > 1.5 and price_change > 0:
        signal = "BULLISH"
        score = 0.6
        desc = f"Volume surge ({ratio:.1f}x avg) with price increase"
    elif ratio > 1.5 and price_change < 0:
        signal = "BEARISH"
        score = -0.6
        desc = f"Volume surge ({ratio:.1f}x avg) with price decrease"
    else:
        signal = "NEUTRAL"
        score = 0.0
        desc = f"Normal volume activity ({ratio:.1f}x avg)"

    return IndicatorResult("Volume", round(ratio, 4), signal, score, desc)


def compute_composite_signal(indicators: List[IndicatorResult]) -> Tuple[str, float]:
    """Combine all indicator scores into a weighted composite signal."""
    total_score = 0.0
    total_weight = 0.0

    for ind in indicators:
        weight = WEIGHTS.get(ind.name, 0.1)
        total_score += ind.score * weight
        total_weight += weight

    if total_weight == 0:
        return "HOLD", 0.0

    normalized_score = total_score / total_weight

    confidence = abs(normalized_score) * 100

    if normalized_score > 0.15:
        signal = "BUY"
    elif normalized_score < -0.15:
        signal = "SELL"
    else:
        signal = "HOLD"
        confidence = max(10, 100 - confidence * 2)

    return signal, round(min(confidence, 99), 1)


def predict_price_range(df: pd.DataFrame) -> Tuple[float, float]:
    """Predict the next 30-second price range based on recent volatility."""
    current_price = float(df["close"].iloc[-1])
    recent_returns = df["close"].pct_change().tail(10).dropna()
    
    if recent_returns.empty:
        return current_price * 0.999, current_price * 1.001

    volatility = float(recent_returns.std())
    momentum = float(recent_returns.mean())

    predicted_move = momentum * 0.5
    predicted_range = volatility * 0.5 * 2

    predicted_low = current_price * (1 + predicted_move - predicted_range)
    predicted_high = current_price * (1 + predicted_move + predicted_range)

    return round(predicted_low, 10), round(predicted_high, 10)


def run_all_indicators(df: pd.DataFrame) -> dict:
    """Run all 6 indicators on the given OHLCV DataFrame."""
    indicators = [
        calculate_rsi(df),
        calculate_macd(df),
        calculate_ema_cross(df),
        calculate_bollinger(df),
        calculate_momentum(df),
        calculate_volume_trend(df),
    ]

    signal, confidence = compute_composite_signal(indicators)
    predicted_low, predicted_high = predict_price_range(df)

    return {
        "indicators": indicators,
        "signal": signal,
        "confidence": confidence,
        "predicted_low": predicted_low,
        "predicted_high": predicted_high,
    }
