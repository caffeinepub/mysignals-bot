import { useCallback, useEffect, useRef, useState } from "react";
import type { Signal } from "../backend.d";
import { Direction, Status } from "../backend.d";

const PAIRS = [
  "BTC/USDT",
  "ETH/USDT",
  "SOL/USDT",
  "BNB/USDT",
  "XRP/USDT",
  "DOGE/USDT",
  "ADA/USDT",
  "AVAX/USDT",
  "LINK/USDT",
  "TON/USDT",
] as const;

const BASE_PRICES: Record<string, number> = {
  "BTC/USDT": 65240,
  "ETH/USDT": 3485,
  "SOL/USDT": 182.4,
  "BNB/USDT": 412.5,
  "XRP/USDT": 0.5824,
  "DOGE/USDT": 0.1624,
  "ADA/USDT": 0.428,
  "AVAX/USDT": 38.92,
  "LINK/USDT": 14.85,
  "TON/USDT": 6.42,
};

const TIMEFRAMES = ["5m", "15m"] as const;
const SCAN_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_SIGNALS_PER_DAY = 30;
const QUALITY_THRESHOLD = 60;

function randomBetween(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

function generateSignal(
  pair: string,
  currentPrice: number,
  idSeed: number,
): Signal | null {
  const quality = Math.random() * 100;
  if (quality <= QUALITY_THRESHOLD) return null;

  const direction = Math.random() > 0.5 ? Direction.buy : Direction.sell;
  const timeframe = TIMEFRAMES[Math.floor(Math.random() * TIMEFRAMES.length)];

  // Enforce strict RRR 3.0: slDist = 0.5% of entry
  const slDist = currentPrice * 0.005;
  let stopLoss: number;
  let takeProfit: number;

  if (direction === Direction.buy) {
    stopLoss = currentPrice - slDist;
    takeProfit = currentPrice + slDist * 3;
  } else {
    stopLoss = currentPrice + slDist;
    takeProfit = currentPrice - slDist * 3;
  }

  return {
    id: BigInt(Date.now() * 1000 + idSeed),
    pair,
    direction,
    entryPrice: currentPrice,
    stopLoss,
    takeProfit,
    rrr: 3.0,
    timeframe,
    status: Status.inactive,
    createdAt: BigInt(Date.now() * 1_000_000),
  };
}

export interface SignalEngineResult {
  signals: Signal[];
  todayCount: number;
  nextScanIn: number;
  isScanning: boolean;
  livePrices: Record<string, number>;
}

export function useSignalEngine(): SignalEngineResult {
  const [signals, setSignals] = useState<Signal[]>([]);
  const [todayCount, setTodayCount] = useState(0);
  const [nextScanIn, setNextScanIn] = useState(SCAN_INTERVAL_MS / 1000);
  const [isScanning, setIsScanning] = useState(false);
  const [livePrices, setLivePrices] = useState<Record<string, number>>(() => ({
    ...BASE_PRICES,
  }));

  const currentPricesRef = useRef<Record<string, number>>({ ...BASE_PRICES });
  const signalIdCounterRef = useRef(0);
  const hasInitialized = useRef(false);

  // Random-walk price update
  const tickPrices = useCallback(() => {
    const updated: Record<string, number> = {};
    for (const pair of PAIRS) {
      const prev = currentPricesRef.current[pair];
      const change = prev * randomBetween(-0.0015, 0.0015);
      updated[pair] = Math.max(prev + change, prev * 0.9);
    }
    currentPricesRef.current = updated;
    setLivePrices({ ...updated });
  }, []);

  // Run a scan cycle: generate 3-5 new signals
  const runScan = useCallback(() => {
    setIsScanning(true);

    // Tick prices before scanning
    const updated: Record<string, number> = {};
    for (const pair of PAIRS) {
      const prev = currentPricesRef.current[pair];
      const change = prev * randomBetween(-0.003, 0.003);
      updated[pair] = Math.max(prev + change, prev * 0.9);
    }
    currentPricesRef.current = updated;
    setLivePrices({ ...updated });

    const newSignals: Signal[] = [];
    const shuffledPairs = [...PAIRS].sort(() => Math.random() - 0.5);
    const targetCount = Math.floor(randomBetween(3, 6));

    for (const pair of shuffledPairs) {
      if (newSignals.length >= targetCount) break;
      signalIdCounterRef.current += 1;
      const sig = generateSignal(
        pair,
        currentPricesRef.current[pair],
        signalIdCounterRef.current,
      );
      if (sig) newSignals.push(sig);
    }

    setSignals((prev) => {
      const combined = [...newSignals, ...prev];
      return combined.slice(0, MAX_SIGNALS_PER_DAY);
    });
    setTodayCount((prev) =>
      Math.min(prev + newSignals.length, MAX_SIGNALS_PER_DAY),
    );

    setTimeout(() => setIsScanning(false), 2000);
    setNextScanIn(SCAN_INTERVAL_MS / 1000);
  }, []);

  // Initial batch on mount
  useEffect(() => {
    if (hasInitialized.current) return;
    hasInitialized.current = true;

    const initial: Signal[] = [];
    const targetInitial = Math.floor(randomBetween(8, 11));

    // Try each pair, generate signal if quality passes
    for (
      let attempt = 0;
      attempt < 30 && initial.length < targetInitial;
      attempt++
    ) {
      const pair = PAIRS[attempt % PAIRS.length];
      signalIdCounterRef.current += 1;
      const sig = generateSignal(
        pair,
        currentPricesRef.current[pair],
        signalIdCounterRef.current,
      );
      if (sig) {
        // Space out creation times
        const offset = BigInt(initial.length * 5 * 60 * 1_000_000_000);
        initial.push({
          ...sig,
          createdAt: sig.createdAt - offset,
        });
      }
    }

    setSignals(initial);
    setTodayCount(initial.length);
  }, []);

  // 5-minute scan interval
  useEffect(() => {
    const scanTimer = setInterval(() => {
      runScan();
    }, SCAN_INTERVAL_MS);

    return () => clearInterval(scanTimer);
  }, [runScan]);

  // Countdown timer — updates every second
  useEffect(() => {
    const countdownTimer = setInterval(() => {
      setNextScanIn((prev) => {
        if (prev <= 1) return SCAN_INTERVAL_MS / 1000;
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(countdownTimer);
  }, []);

  // Live price tick every 3 seconds
  useEffect(() => {
    const priceTimer = setInterval(tickPrices, 3000);
    return () => clearInterval(priceTimer);
  }, [tickPrices]);

  return { signals, todayCount, nextScanIn, isScanning, livePrices };
}
