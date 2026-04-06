# MySignals Bot

## Current State
A mobile-first crypto trading signals dashboard with:
- 6 static/fallback signals for BTC, ETH, SOL, BNB, XRP, DOGE
- Signal cards with Entry, SL, TP, RRR 3.0, one-tap Activate
- Dashboard summary (Today's signals count + paper profit tracker)
- Market tab with 8 pairs showing demo prices
- Bottom nav: Dashboard, Signals, Market tabs
- Backend integration via useGetAllSignals, useGetTodaySummary, useToggleSignal
- Fallback to FALLBACK_SIGNALS when backend returns empty

## Requested Changes (Diff)

### Add
- Signal auto-generation engine (frontend-only, no backend changes needed): a `useSignalEngine` hook that:
  - Covers all 10 pairs: BTC/USDT, ETH/USDT, SOL/USDT, BNB/USDT, XRP/USDT, DOGE/USDT, ADA/USDT, AVAX/USDT, LINK/USDT, TON/USDT
  - Simulates scanning on 5-min and 15-min timeframes
  - Generates fresh signals every 5 minutes (using setInterval) up to 30 per day
  - Each signal enforces strict RRR 3.0: SL distance = Entry × 0.5%, TP distance = SL × 3 exactly
  - For BUY: SL = Entry - slDist, TP = Entry + (slDist × 3)
  - For SELL: SL = Entry + slDist, TP = Entry - (slDist × 3)
  - Only shows "high quality" signals (simulated via a quality score filter)
  - Generates 3-5 signals per scan cycle, deduplicating pairs within the same cycle
- Updated signal card to prominently display:
  - Entry | SL (−10 units risk) | TP (+30 units reward) | RRR 3.0
  - Risk label showing "Risk: 1% acct" badge
  - SL and TP show both price AND distance in % (e.g. "$64,590 (−0.5%)")
- Popup chart modal: clicking on a signal card (not the Activate button) opens a simple line chart showing the last 20 simulated candles for that pair with entry/sl/tp lines marked
- Scan status bar below header: "Scanning 10 pairs... Next scan in 4:32" countdown timer
- Daily signal counter badge: "12/30 signals today"
- Market tab: expand to all 10 pairs with simulated live price ticking (small random walk every 3s)

### Modify
- FALLBACK_SIGNALS: Replace with 10 signals (one per pair) with proper RRR 3.0 math applied
- Dashboard summary: Show "X/30 signals today" instead of just count
- Auto-refresh label: change from "60s" to "5 min scan"
- Signal card layout: add Risk badge ("1% risk") and show SL/TP with % distance
- Header subtitle: update to "10 pairs · 5m & 15m · RRR 3.0"

### Remove
- Nothing removed, only enhanced

## Implementation Plan
1. Create `src/frontend/src/hooks/useSignalEngine.ts`: signal generation logic with 10 pairs, demo prices, RRR 3.0 enforcement, 5-min interval, 30/day cap, quality filter
2. Create `src/frontend/src/hooks/useScanCountdown.ts`: countdown timer hook for next scan
3. Create `src/frontend/src/components/ChartModal.tsx`: popup chart with line chart of simulated candles + entry/sl/tp lines using recharts or a simple canvas-based chart
4. Update `App.tsx`:
   - Replace FALLBACK_SIGNALS with 10-pair RRR 3.0 signals
   - Integrate useSignalEngine for live signal generation
   - Add scan status bar
   - Add daily counter badge
   - Update signal card metrics display
   - Add ChartModal integration (click card body = open chart)
   - Update Market tab to 10 pairs with simulated price ticking
