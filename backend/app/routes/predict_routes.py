"""Prediction route — fetch live data and return analysis."""

from fastapi import APIRouter, HTTPException
from app.predictor import get_prediction, get_popular_symbols
from app.schemas import PredictionResponse
from typing import List

router = APIRouter(tags=["Prediction"])


@router.get("/symbols", response_model=List[str])
async def list_symbols():
    """Return a list of available trading symbols."""
    return await get_popular_symbols()


@router.get("/predict/{symbol}", response_model=PredictionResponse)
async def predict_symbol(symbol: str):
    """
    Fetch Binance 1m candles for the given symbol,
    calculate all technical indicators, and return
    a composite BUY/SELL/HOLD signal with confidence.
    """
    try:
        result = await get_prediction(symbol)
        return PredictionResponse(**result)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(
            status_code=502,
            detail=f"Failed to fetch data for {symbol}: {str(e)}",
        )
