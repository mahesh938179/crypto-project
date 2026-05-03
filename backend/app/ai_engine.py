import os
from google import genai
from google.genai import types
from typing import Optional
from dotenv import load_dotenv

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

if GEMINI_API_KEY:
    client = genai.Client(api_key=GEMINI_API_KEY)
    MODEL_ID = 'gemini-1.5-flash'
else:
    client = None
    MODEL_ID = None

async def generate_with_fallback(prompt: str, use_news: bool = False) -> str:
    """Multi-stage fallback with Google Search grounding support."""
    if not client: return "AI Offline"
    
    config = None
    if use_news:
        config = types.GenerateContentConfig(
            tools=[types.Tool(google_search=types.GoogleSearchRetrieval())]
        )

    # List of models to try in order
    models_to_try = [
        'models/gemini-1.5-flash',
        'gemini-flash-latest',
        'gemini-pro-latest',
        'gemini-2.5-flash-lite'
    ]

    last_error = ""
    for model_name in models_to_try:
        try:
            print(f"AI: Attempting {model_name} (News: {use_news})...")
            response = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=config
            )
            if response and response.text:
                return response.text.strip()
            else:
                print(f"AI: {model_name} returned empty text or was blocked by filters.")
                continue
        except Exception as e:
            print(f"AI: {model_name} failed: {e}")
            last_error = str(e)
            continue
            
    return f"AI Failed (VER:NEWS). Last error: {last_error}"

async def get_ai_market_insight(symbol: str, indicators: dict) -> str:
    """Generate AI market analysis based on technical indicators AND real-time news."""
    if not client:
        return "AI Analysis is currently unavailable."

    prompt = f"""
    You are a professional crypto quant analyst. Analyze the following technical indicators and search the internet for the LATEST NEWS for {symbol}:
    - Signal: {indicators['signal']}
    - Confidence: {indicators['confidence']}%
    - Indicators: {[{'name': i.name, 'signal': i.signal, 'desc': i.description} for i in indicators['indicators']]}
    - Predicted Range: ${indicators['predicted_low']} - ${indicators['predicted_high']}

    TASK:
    1. Search for recent news/events regarding {symbol} or general market sentiment.
    2. Synthesize the news with the technical indicators above.
    3. Generate a high-fidelity TRADING SIGNAL. 

    CRITICAL INSTRUCTION: Be DECISIVE. Avoid recommending 'HOLD' unless the market is completely flat or chaotic. Use the news sentiment to tilt neutral technicals into a BUY or SELL if there is a clear bias. You are a high-stakes trader, not a risk-averse bot.

    OUTPUT FORMAT:
    - RECOMMENDATION: (BUY, SELL, or HOLD)
    - ENTRY: (Best entry price)
    - TAKE PROFIT: (Target price)
    - STOP LOSS: (Safety exit)
    - NEWS SENTIMENT: (1-sentence summary of news impact) [price increases or decreases]
    - STRATEGY: (2-sentence logic) [price increases or decreases]

    Use a professional tone. Be precise.
    """

    try:
        return await generate_with_fallback(prompt, use_news=True)
    except Exception as e:
        return f"AI analysis failed: {str(e)}"

async def get_portfolio_advisor(portfolio_data: dict) -> str:
    """Analyze portfolio health and provide AI advice."""
    if not client:
        return "AI Portfolio Advisor is offline."

    prompt = f"""
    You are a high-stakes portfolio manager. Analyze this user's current paper trading portfolio:
    - Net Worth: ${portfolio_data['total_value']}
    - ROE: {portfolio_data['total_pnl_percent']}%
    - Cash Balance: ${portfolio_data['cash_balance']}
    - Top Holding: {portfolio_data['best_performer']}
    - Worst Holding: {portfolio_data['worst_performer']}
    - Asset Count: {len(portfolio_data['positions'])}

    Give the user 3 specific, actionable tips to improve their performance or manage risk.
    Be direct, concise, and smart. Max 120 words.
    """

    try:
        return await generate_with_fallback(prompt, use_news=False)
    except Exception as e:
        return f"AI advisor failed: {str(e)}"
