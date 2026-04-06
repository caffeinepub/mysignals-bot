import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Toaster } from "@/components/ui/sonner";
import {
  Activity,
  BarChart2,
  Bell,
  CheckCircle2,
  ChevronRight,
  LayoutDashboard,
  Send,
  TrendingDown,
  TrendingUp,
  Twitter,
  Zap,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import type { Signal } from "./backend.d";
import { Direction, Status } from "./backend.d";
import { ChartModal } from "./components/ChartModal";
import {
  useGetAllSignals,
  useGetTodaySummary,
  useToggleSignal,
} from "./hooks/useQueries";
import { useSignalEngine } from "./hooks/useSignalEngine";

// ─── Fallback signals — 10 pairs, strict RRR 3.0 ─────────────────────────────
const FALLBACK_SIGNALS: Signal[] = [
  {
    id: BigInt(1),
    pair: "BTC/USDT",
    direction: Direction.buy,
    entryPrice: 65240,
    stopLoss: 64913.8,
    takeProfit: 66218.6,
    rrr: 3.0,
    timeframe: "5m",
    status: Status.active,
    createdAt: BigInt(Date.now() * 1_000_000),
  },
  {
    id: BigInt(2),
    pair: "ETH/USDT",
    direction: Direction.sell,
    entryPrice: 3485,
    stopLoss: 3502.425,
    takeProfit: 3432.725,
    rrr: 3.0,
    timeframe: "5m",
    status: Status.inactive,
    createdAt: BigInt((Date.now() - 300_000) * 1_000_000),
  },
  {
    id: BigInt(3),
    pair: "SOL/USDT",
    direction: Direction.buy,
    entryPrice: 182.4,
    stopLoss: 181.488,
    takeProfit: 185.136,
    rrr: 3.0,
    timeframe: "15m",
    status: Status.inactive,
    createdAt: BigInt((Date.now() - 600_000) * 1_000_000),
  },
  {
    id: BigInt(4),
    pair: "BNB/USDT",
    direction: Direction.sell,
    entryPrice: 412.5,
    stopLoss: 414.5625,
    takeProfit: 406.3125,
    rrr: 3.0,
    timeframe: "5m",
    status: Status.inactive,
    createdAt: BigInt((Date.now() - 900_000) * 1_000_000),
  },
  {
    id: BigInt(5),
    pair: "XRP/USDT",
    direction: Direction.buy,
    entryPrice: 0.5824,
    stopLoss: 0.579488,
    takeProfit: 0.591136,
    rrr: 3.0,
    timeframe: "15m",
    status: Status.inactive,
    createdAt: BigInt((Date.now() - 1_200_000) * 1_000_000),
  },
  {
    id: BigInt(6),
    pair: "DOGE/USDT",
    direction: Direction.sell,
    entryPrice: 0.1624,
    stopLoss: 0.163212,
    takeProfit: 0.159964,
    rrr: 3.0,
    timeframe: "5m",
    status: Status.inactive,
    createdAt: BigInt((Date.now() - 1_500_000) * 1_000_000),
  },
  {
    id: BigInt(7),
    pair: "ADA/USDT",
    direction: Direction.buy,
    entryPrice: 0.428,
    stopLoss: 0.42586,
    takeProfit: 0.43442,
    rrr: 3.0,
    timeframe: "15m",
    status: Status.inactive,
    createdAt: BigInt((Date.now() - 1_800_000) * 1_000_000),
  },
  {
    id: BigInt(8),
    pair: "AVAX/USDT",
    direction: Direction.sell,
    entryPrice: 38.92,
    stopLoss: 39.1146,
    takeProfit: 38.3362,
    rrr: 3.0,
    timeframe: "5m",
    status: Status.inactive,
    createdAt: BigInt((Date.now() - 2_100_000) * 1_000_000),
  },
  {
    id: BigInt(9),
    pair: "LINK/USDT",
    direction: Direction.buy,
    entryPrice: 14.85,
    stopLoss: 14.77575,
    takeProfit: 15.07275,
    rrr: 3.0,
    timeframe: "15m",
    status: Status.inactive,
    createdAt: BigInt((Date.now() - 2_400_000) * 1_000_000),
  },
  {
    id: BigInt(10),
    pair: "TON/USDT",
    direction: Direction.sell,
    entryPrice: 6.42,
    stopLoss: 6.4521,
    takeProfit: 6.3237,
    rrr: 3.0,
    timeframe: "5m",
    status: Status.inactive,
    createdAt: BigInt((Date.now() - 2_700_000) * 1_000_000),
  },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────
function formatPrice(price: number, pair: string): string {
  if (pair.startsWith("BTC")) {
    return price.toLocaleString("en-US", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    });
  }
  if (price >= 1000) {
    return price.toLocaleString("en-US", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    });
  }
  if (price >= 1) {
    return price.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
  return price.toLocaleString("en-US", {
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
  });
}

function timeAgo(ns: bigint): string {
  const ms = Number(ns) / 1_000_000;
  const diff = Date.now() - ms;
  if (diff < 60_000) return "Just now";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  return `${Math.floor(diff / 3_600_000)}h ago`;
}

function formatCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

// ─── Bottom tabs ──────────────────────────────────────────────────────────────
type Tab = "dashboard" | "signals" | "chart";

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: "dashboard", label: "Dashboard", icon: <LayoutDashboard size={20} /> },
  { id: "signals", label: "Signals", icon: <Activity size={20} /> },
  { id: "chart", label: "Market", icon: <BarChart2 size={20} /> },
];

// ─── Scan Status Bar ──────────────────────────────────────────────────────────
function ScanStatusBar({
  isScanning,
  nextScanIn,
  todayCount,
}: {
  isScanning: boolean;
  nextScanIn: number;
  todayCount: number;
}) {
  return (
    <div
      data-ocid="scan.panel"
      className="mx-4 mb-4 px-3 py-2 rounded-xl flex items-center gap-2 text-xs"
      style={{
        background: "oklch(0.17 0.016 240)",
        border: "1px solid oklch(0.24 0.018 240)",
      }}
    >
      {/* Pulsing dot */}
      <span
        className={[
          "w-2 h-2 rounded-full flex-shrink-0",
          isScanning ? "bg-signal-buy animate-pulse" : "bg-muted-foreground/60",
        ].join(" ")}
      />
      <span className="text-muted-foreground">
        {isScanning ? (
          <span className="text-signal-buy font-semibold">Scanning...</span>
        ) : (
          "Scanning 10 pairs on 5m & 15m"
        )}
      </span>
      <span className="text-muted-foreground/50 mx-1">|</span>
      <span className="text-muted-foreground">
        Next scan:{" "}
        <span className="font-mono-data font-semibold text-foreground">
          {formatCountdown(nextScanIn)}
        </span>
      </span>
      <span className="text-muted-foreground/50 mx-1">|</span>
      <span className="ml-auto text-muted-foreground whitespace-nowrap">
        <span className="font-bold text-foreground">{todayCount}</span>/30
        signals today
      </span>
    </div>
  );
}

// ─── Signal Card ──────────────────────────────────────────────────────────────
function SignalCard({
  signal,
  index,
  onActivate,
  onOpenChart,
  isLoading,
}: {
  signal: Signal;
  index: number;
  onActivate: (id: bigint) => void;
  onOpenChart: (signal: Signal) => void;
  isLoading: boolean;
}) {
  const isBuy = signal.direction === Direction.buy;
  const isActive = signal.status === Status.active;

  const slDist = Math.abs(signal.stopLoss - signal.entryPrice);
  const tpDist = Math.abs(signal.takeProfit - signal.entryPrice);
  const slPct = ((slDist / signal.entryPrice) * 100).toFixed(1);
  const tpPct = ((tpDist / signal.entryPrice) * 100).toFixed(1);
  const slSign = isBuy ? "-" : "+";
  const tpSign = isBuy ? "+" : "-";

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.07, duration: 0.4, ease: "easeOut" }}
      data-ocid={`signals.item.${index + 1}`}
      className={[
        "relative flex overflow-hidden rounded-2xl border",
        "transition-shadow duration-300",
        isActive
          ? isBuy
            ? "border-[oklch(0.72_0.19_155/0.5)] shadow-buy-glow"
            : "border-[oklch(0.62_0.22_22/0.5)] shadow-sell-glow"
          : "border-border card-default-shadow",
      ].join(" ")}
      style={{
        background:
          "linear-gradient(145deg, oklch(0.19 0.018 240), oklch(0.155 0.014 240))",
      }}
    >
      {/* Left slab — button for chart */}
      <button
        type="button"
        onClick={() => onOpenChart(signal)}
        className={[
          "flex flex-col items-center justify-center px-4 py-5 min-w-[110px] cursor-pointer border-0",
          isBuy ? "signal-buy-bg" : "signal-sell-bg",
        ].join(" ")}
        aria-label={`Open ${signal.pair} chart`}
      >
        {isBuy ? (
          <TrendingUp size={22} className="text-white/80 mb-1" />
        ) : (
          <TrendingDown size={22} className="text-white/80 mb-1" />
        )}
        <span className="font-display font-extrabold text-white text-2xl leading-none tracking-wide">
          {isBuy ? "BUY" : "SELL"}
        </span>
        <span className="text-white/90 font-bold text-xs mt-1.5 text-center leading-tight">
          {signal.pair}
        </span>
        <div className="flex flex-col items-center gap-1 mt-2">
          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/20 text-white">
            {signal.timeframe.toUpperCase()}
          </span>
          <span
            className="text-[9px] font-semibold px-2 py-0.5 rounded-full"
            style={{
              background: "oklch(0.75 0.18 84 / 0.25)",
              color: "oklch(0.85 0.16 84)",
            }}
          >
            1% Risk
          </span>
        </div>
      </button>

      {/* Right section — also opens chart */}
      <button
        type="button"
        className="flex flex-col flex-1 px-4 py-4 gap-2 cursor-pointer text-left border-0 bg-transparent w-full min-w-0"
        onClick={() => onOpenChart(signal)}
        aria-label={`View ${signal.pair} chart details`}
      >
        {/* Metrics grid */}
        <div className="grid grid-cols-3 gap-x-3 gap-y-1.5 w-full">
          <MetricItem
            label="Entry"
            value={`$${formatPrice(signal.entryPrice, signal.pair)}`}
          />
          <MetricItem
            label="SL"
            value={`$${formatPrice(signal.stopLoss, signal.pair)}`}
            subValue={`(${slSign}${slPct}%)`}
            danger
          />
          <MetricItem
            label="TP"
            value={`$${formatPrice(signal.takeProfit, signal.pair)}`}
            subValue={`(${tpSign}${tpPct}%)`}
            positive
          />
          <MetricItem label="RRR" value="3.0:1" accent />
          <div className="col-span-2">
            <MetricItem label="Posted" value={timeAgo(signal.createdAt)} />
          </div>
        </div>

        {/* Action button — stops propagation to prevent chart open */}
        <button
          type="button"
          data-ocid={`signals.${isActive ? "save_button" : "primary_button"}.${index + 1}`}
          onClick={(e) => {
            e.stopPropagation();
            onActivate(signal.id);
          }}
          disabled={isLoading}
          className={[
            "mt-1 w-full rounded-xl py-2.5 text-sm font-bold text-white",
            "flex items-center justify-center gap-2 transition-all duration-200",
            "active:scale-[0.97] disabled:opacity-60",
            isActive
              ? isBuy
                ? "bg-[oklch(0.45_0.18_155)] hover:bg-[oklch(0.42_0.18_155)]"
                : "bg-[oklch(0.45_0.18_22)] hover:bg-[oklch(0.42_0.18_22)]"
              : isBuy
                ? "bg-gradient-to-r from-[oklch(0.55_0.2_155)] to-[oklch(0.48_0.18_155)] hover:from-[oklch(0.58_0.2_155)]"
                : "bg-gradient-to-r from-[oklch(0.6_0.22_22)] to-[oklch(0.52_0.2_22)] hover:from-[oklch(0.63_0.22_22)]",
          ].join(" ")}
        >
          {isActive ? (
            <>
              <CheckCircle2 size={15} />
              Active ✓
            </>
          ) : (
            <>
              <Zap size={15} />
              Activate Signal
            </>
          )}
        </button>

        {/* Tap for chart hint */}
        <p className="text-right text-[9px] text-muted-foreground/60 -mt-1">
          tap card for chart ›
        </p>
      </button>

      {/* Active indicator dot */}
      {isActive && (
        <span className="absolute top-3 right-3 w-2 h-2 rounded-full bg-signal-buy animate-pulse" />
      )}
    </motion.div>
  );
}

function MetricItem({
  label,
  value,
  subValue,
  positive,
  danger,
  accent,
}: {
  label: string;
  value: string;
  subValue?: string;
  positive?: boolean;
  danger?: boolean;
  accent?: boolean;
}) {
  return (
    <div className="flex flex-col">
      <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
        {label}
      </span>
      <span
        className={[
          "text-sm font-bold font-mono leading-tight",
          positive
            ? "text-signal-buy"
            : danger
              ? "text-[oklch(0.72_0.22_22)]"
              : accent
                ? "text-electric-blue"
                : "text-foreground",
        ].join(" ")}
      >
        {value}
      </span>
      {subValue && (
        <span
          className={[
            "text-[10px] font-semibold leading-tight",
            positive
              ? "text-signal-buy/70"
              : danger
                ? "text-[oklch(0.72_0.22_22/0.7)]"
                : "text-muted-foreground",
          ].join(" ")}
        >
          {subValue}
        </span>
      )}
    </div>
  );
}

// ─── Summary cards ────────────────────────────────────────────────────────────
function SummaryCards({
  totalSignals,
  todayCount,
  paperProfit,
  nextScanIn,
  isLoading,
}: {
  totalSignals: bigint;
  todayCount: number;
  paperProfit: number;
  nextScanIn: number;
  isLoading: boolean;
}) {
  const profitIsPositive = paperProfit >= 0;
  const displayCount = todayCount > 0 ? todayCount : Number(totalSignals);

  return (
    <div className="grid grid-cols-2 gap-3 px-4 mb-5">
      {/* Today's Activity */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        data-ocid="dashboard.card"
        className="rounded-2xl border border-border p-4 card-surface card-default-shadow"
      >
        <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">
          Today's Activity
        </p>
        {isLoading ? (
          <>
            <Skeleton className="h-8 w-16 mb-1 bg-muted" />
            <Skeleton className="h-3 w-20 bg-muted" />
          </>
        ) : (
          <>
            <div className="flex items-end gap-1">
              <span className="font-display text-4xl font-extrabold text-foreground leading-none">
                {displayCount}
              </span>
              <span className="text-muted-foreground text-xs pb-1">/30</span>
            </div>
            <div className="mt-2 flex items-center gap-1.5">
              <span className="text-[11px] text-muted-foreground">
                Next scan
              </span>
              <span className="text-[11px] font-bold font-mono-data text-electric-blue">
                {formatCountdown(nextScanIn)}
              </span>
            </div>
          </>
        )}
      </motion.div>

      {/* Profit Tracker */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4, delay: 0.08, ease: "easeOut" }}
        data-ocid="dashboard.profit_card"
        className="rounded-2xl border border-border p-4 card-surface card-default-shadow"
      >
        <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">
          Profit Tracker
        </p>
        {isLoading ? (
          <>
            <Skeleton className="h-8 w-20 mb-1 bg-muted" />
            <Skeleton className="h-3 w-16 bg-muted" />
          </>
        ) : (
          <>
            <div className="flex items-end gap-1">
              <span
                className={[
                  "font-display text-3xl font-extrabold leading-none",
                  profitIsPositive
                    ? "text-signal-buy"
                    : "text-[oklch(0.72_0.22_22)]",
                ].join(" ")}
              >
                {profitIsPositive ? "+" : ""}
                {paperProfit.toFixed(1)}%
              </span>
            </div>
            <div className="mt-2 flex items-center gap-1.5">
              <span className="text-[11px] text-muted-foreground">
                Paper trading
              </span>
              <span className="text-[11px] font-bold text-signal-buy">
                +14.2% today
              </span>
            </div>
          </>
        )}
      </motion.div>
    </div>
  );
}

// ─── Skeleton signal card ─────────────────────────────────────────────────────
function SkeletonSignalCard() {
  return (
    <div
      data-ocid="signals.loading_state"
      className="flex overflow-hidden rounded-2xl border border-border card-default-shadow"
      style={{
        background:
          "linear-gradient(145deg, oklch(0.19 0.018 240), oklch(0.155 0.014 240))",
      }}
    >
      <div className="flex flex-col items-center justify-center px-4 py-5 min-w-[110px] bg-muted">
        <Skeleton className="h-6 w-12 mb-2 bg-background/30" />
        <Skeleton className="h-4 w-16 bg-background/30" />
      </div>
      <div className="flex flex-col flex-1 px-4 py-4 gap-3">
        <div className="grid grid-cols-3 gap-2">
          {(["e", "sl", "tp", "rrr", "time"] as const).map((field) => (
            <div key={field} className="flex flex-col gap-1">
              <Skeleton className="h-2 w-8 bg-muted" />
              <Skeleton className="h-4 w-12 bg-muted" />
            </div>
          ))}
        </div>
        <Skeleton className="h-9 w-full rounded-xl bg-muted" />
      </div>
    </div>
  );
}

// ─── Market Tab ───────────────────────────────────────────────────────────────
const BASE_MARKET_PRICES: Record<string, number> = {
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

const MARKET_PAIRS = Object.keys(BASE_MARKET_PRICES);

function MarketTab({ livePrices }: { livePrices: Record<string, number> }) {
  const initialPricesRef = useRef<Record<string, number>>({
    ...BASE_MARKET_PRICES,
  });

  const pairData = useMemo(() => {
    return MARKET_PAIRS.map((pair) => {
      const current = livePrices[pair] ?? BASE_MARKET_PRICES[pair];
      const initial = initialPricesRef.current[pair];
      const changePct = ((current - initial) / initial) * 100;
      return {
        pair,
        price: current,
        changePct,
        up: changePct >= 0,
      };
    });
  }, [livePrices]);

  function formatDisplayPrice(price: number, pair: string): string {
    if (pair.startsWith("BTC"))
      return `$${price.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
    if (price >= 1000)
      return `$${price.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
    if (price >= 1)
      return `$${price.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    return `$${price.toLocaleString("en-US", { minimumFractionDigits: 4, maximumFractionDigits: 4 })}`;
  }

  return (
    <div className="px-4 pb-6">
      <h2 className="font-display text-lg font-bold text-foreground mb-4">
        Market Pulse
      </h2>
      <div className="flex flex-col gap-2">
        {pairData.map((item, i) => (
          <motion.div
            key={item.pair}
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.04 }}
            data-ocid={`market.item.${i + 1}`}
            className="flex items-center justify-between rounded-xl border border-border px-4 py-3 card-surface"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center">
                <span className="text-[10px] font-bold text-foreground">
                  {item.pair.split("/")[0].slice(0, 3)}
                </span>
              </div>
              <span className="font-semibold text-foreground text-sm">
                {item.pair}
              </span>
            </div>
            <div className="flex flex-col items-end">
              <span className="font-mono-data text-sm font-bold text-foreground">
                {formatDisplayPrice(item.price, item.pair)}
              </span>
              <span
                className={`text-xs font-semibold ${
                  item.up ? "text-signal-buy" : "text-[oklch(0.72_0.22_22)]"
                }`}
              >
                {item.up ? "+" : ""}
                {item.changePct.toFixed(2)}%
              </span>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>("dashboard");
  const [optimisticStatuses, setOptimisticStatuses] = useState<
    Record<string, Status>
  >({});
  const [chartSignal, setChartSignal] = useState<Signal | null>(null);
  const [chartOpen, setChartOpen] = useState(false);

  const signalsQuery = useGetAllSignals();
  const summaryQuery = useGetTodaySummary();
  const toggleMutation = useToggleSignal();
  const engine = useSignalEngine();

  // Merge: backend signals if available, else engine signals, else fallback
  const rawSignals: Signal[] = useMemo(() => {
    if (signalsQuery.data && signalsQuery.data.length > 0)
      return signalsQuery.data;
    if (engine.signals.length > 0) return engine.signals;
    return FALLBACK_SIGNALS;
  }, [signalsQuery.data, engine.signals]);

  const signals = rawSignals.map((s) => ({
    ...s,
    status: optimisticStatuses[s.id.toString()] ?? s.status,
  }));

  const summary = summaryQuery.data ?? {
    paperProfit: 14.2,
    totalSignals: BigInt(signals.length),
    activeSignals: BigInt(
      signals.filter((s) => s.status === Status.active).length,
    ),
  };

  function handleActivate(id: bigint) {
    const key = id.toString();
    const current =
      optimisticStatuses[key] ?? signals.find((s) => s.id === id)?.status;
    const next = current === Status.active ? Status.inactive : Status.active;

    setOptimisticStatuses((prev) => ({ ...prev, [key]: next }));

    toggleMutation.mutate(id, {
      onSuccess: () => {
        toast.success(
          next === Status.active ? "Signal activated!" : "Signal deactivated",
        );
      },
      onError: () => {
        setOptimisticStatuses((prev) => {
          const clone = { ...prev };
          delete clone[key];
          return clone;
        });
        toast.error("Could not update signal. Try again.");
      },
    });
  }

  function handleOpenChart(signal: Signal) {
    setChartSignal(signal);
    setChartOpen(true);
  }

  const isSignalsLoading = signalsQuery.isLoading;
  const isSummaryLoading = summaryQuery.isLoading;

  return (
    <div
      className="min-h-screen w-full flex flex-col"
      style={{ background: "oklch(0.13 0.012 240)" }}
    >
      {/* Background accent lines */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            "repeating-linear-gradient(135deg, oklch(0.55 0.12 195 / 0.025) 0px, oklch(0.55 0.12 195 / 0.025) 1px, transparent 1px, transparent 48px)",
        }}
      />

      {/* Mobile-capped content */}
      <div className="relative z-10 flex flex-col min-h-screen w-full max-w-[480px] mx-auto">
        {/* ── Header ── */}
        <header className="flex items-center justify-between px-4 pt-5 pb-3">
          <div className="flex items-center gap-2">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center"
              style={{
                background:
                  "linear-gradient(135deg, oklch(0.6 0.2 264), oklch(0.5 0.22 264))",
              }}
            >
              <span className="font-display font-black text-white text-sm">
                M
              </span>
            </div>
            <span className="font-display font-bold text-foreground text-base leading-tight">
              MySignals
              <span className="text-electric-blue"> Bot</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              data-ocid="header.button"
              className="relative p-2 rounded-full hover:bg-muted transition-colors"
              aria-label="Notifications"
            >
              <Bell size={18} className="text-muted-foreground" />
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-electric-blue" />
            </button>
            <Badge
              data-ocid="header.toggle"
              variant="outline"
              className="border-[oklch(0.72_0.19_155/0.4)] text-signal-buy bg-[oklch(0.72_0.19_155/0.08)] text-[11px] font-semibold gap-1.5"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-signal-buy animate-pulse" />
              Paper Trading
            </Badge>
          </div>
        </header>

        {/* ── Page title ── */}
        <div className="px-4 mb-3">
          <h1 className="font-display text-2xl font-extrabold text-foreground leading-tight">
            Trading Signals
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            10 pairs · 5m &amp; 15m · RRR 3.0
          </p>
        </div>

        {/* ── Scan Status Bar ── */}
        <ScanStatusBar
          isScanning={engine.isScanning}
          nextScanIn={engine.nextScanIn}
          todayCount={
            engine.todayCount > 0 ? engine.todayCount : signals.length
          }
        />

        {/* ── Main scrollable content ── */}
        <main className="flex-1 overflow-y-auto pb-24">
          <AnimatePresence mode="wait">
            {activeTab === "dashboard" || activeTab === "signals" ? (
              <motion.div
                key="signals-view"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                {/* Summary row */}
                <SummaryCards
                  totalSignals={summary.totalSignals}
                  todayCount={
                    engine.todayCount > 0 ? engine.todayCount : signals.length
                  }
                  paperProfit={summary.paperProfit}
                  nextScanIn={engine.nextScanIn}
                  isLoading={isSummaryLoading}
                />

                {/* Signals label */}
                <div className="px-4 mb-3 flex items-center justify-between">
                  <h2 className="font-display text-base font-bold text-foreground">
                    {activeTab === "dashboard"
                      ? "Today's Signals"
                      : "All Signals"}
                  </h2>
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <span
                      className={[
                        "w-1.5 h-1.5 rounded-full",
                        engine.isScanning
                          ? "animate-pulse bg-signal-buy"
                          : "bg-muted-foreground/50",
                      ].join(" ")}
                    />
                    Next scan 5m
                  </div>
                </div>

                {/* Signal cards */}
                <div className="px-4 flex flex-col gap-4">
                  {isSignalsLoading ? (
                    <>
                      <SkeletonSignalCard />
                      <SkeletonSignalCard />
                      <SkeletonSignalCard />
                    </>
                  ) : signals.length === 0 ? (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      data-ocid="signals.empty_state"
                      className="flex flex-col items-center justify-center py-16 text-center"
                    >
                      <Activity
                        size={40}
                        className="text-muted-foreground mb-3"
                      />
                      <p className="text-foreground font-semibold">
                        No signals yet
                      </p>
                      <p className="text-muted-foreground text-sm mt-1">
                        Signals will appear as markets open
                      </p>
                    </motion.div>
                  ) : (
                    signals.map((signal, i) => (
                      <SignalCard
                        key={signal.id.toString()}
                        signal={signal}
                        index={i}
                        onActivate={handleActivate}
                        onOpenChart={handleOpenChart}
                        isLoading={
                          toggleMutation.isPending &&
                          toggleMutation.variables === signal.id
                        }
                      />
                    ))
                  )}
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="market-view"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <MarketTab livePrices={engine.livePrices} />
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        {/* ── Bottom tab bar ── */}
        <nav
          className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] z-50"
          style={{
            background:
              "linear-gradient(to top, oklch(0.15 0.014 240 / 0.98), oklch(0.15 0.014 240 / 0.85))",
            borderTop: "1px solid oklch(0.26 0.02 240)",
            backdropFilter: "blur(12px)",
            WebkitBackdropFilter: "blur(12px)",
          }}
        >
          <div className="flex items-stretch h-16">
            {TABS.map((tab) => {
              const isTabActive = activeTab === tab.id;
              return (
                <button
                  type="button"
                  key={tab.id}
                  data-ocid={`nav.${tab.id}.tab`}
                  onClick={() => setActiveTab(tab.id)}
                  className={[
                    "flex-1 flex flex-col items-center justify-center gap-1 pt-1 pb-1 transition-colors",
                    isTabActive
                      ? "text-electric-blue"
                      : "text-muted-foreground",
                  ].join(" ")}
                  aria-label={tab.label}
                >
                  <div className="relative">
                    {tab.icon}
                    {isTabActive && (
                      <motion.span
                        layoutId="tab-dot"
                        className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full"
                        style={{ background: "oklch(0.6 0.2 264)" }}
                      />
                    )}
                  </div>
                  <span className="text-[10px] font-semibold leading-none">
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* ── Footer ── */}
        <footer
          style={{
            background: "oklch(0.15 0.014 240)",
            borderTop: "1px solid oklch(0.22 0.018 240)",
          }}
          className="px-4 py-5 mb-16"
        >
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <div
                  className="w-5 h-5 rounded flex items-center justify-center"
                  style={{
                    background:
                      "linear-gradient(135deg, oklch(0.6 0.2 264), oklch(0.5 0.22 264))",
                  }}
                >
                  <span className="font-display font-black text-white text-[9px]">
                    M
                  </span>
                </div>
                <span className="font-display font-bold text-foreground text-xs">
                  MySignals Bot
                </span>
              </div>
              <div className="flex items-center gap-3">
                <a
                  href="https://twitter.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  data-ocid="footer.link"
                  className="text-muted-foreground hover:text-foreground transition-colors"
                  aria-label="Twitter"
                >
                  <Twitter size={14} />
                </a>
                <a
                  href="https://t.me"
                  target="_blank"
                  rel="noopener noreferrer"
                  data-ocid="footer.telegram.link"
                  className="text-muted-foreground hover:text-foreground transition-colors"
                  aria-label="Telegram"
                >
                  <Send size={14} />
                </a>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <p className="text-[10px] text-muted-foreground">
                Paper trading only · Not financial advice
              </p>
              <a
                href="/privacy"
                data-ocid="footer.privacy.link"
                className="text-[10px] text-muted-foreground hover:text-foreground transition-colors flex items-center gap-0.5"
              >
                Privacy Policy <ChevronRight size={10} />
              </a>
            </div>
            <p className="text-[10px] text-muted-foreground">
              © {new Date().getFullYear()}. Built with ♥ using{" "}
              <a
                href={`https://caffeine.ai?utm_source=caffeine-footer&utm_medium=referral&utm_content=${encodeURIComponent(typeof window !== "undefined" ? window.location.hostname : "")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-foreground transition-colors"
              >
                caffeine.ai
              </a>
            </p>
          </div>
        </footer>
      </div>

      {/* ── Chart Modal ── */}
      <ChartModal
        signal={chartSignal}
        open={chartOpen}
        onClose={() => setChartOpen(false)}
      />

      <Toaster
        position="top-center"
        toastOptions={{
          style: {
            background: "oklch(0.19 0.018 240)",
            border: "1px solid oklch(0.26 0.02 240)",
            color: "oklch(0.92 0.008 240)",
          },
        }}
      />
    </div>
  );
}
