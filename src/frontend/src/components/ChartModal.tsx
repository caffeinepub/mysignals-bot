import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { X } from "lucide-react";
import { useMemo } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Signal } from "../backend.d";
import { Direction } from "../backend.d";

interface ChartModalProps {
  signal: Signal | null;
  open: boolean;
  onClose: () => void;
}

function formatPrice(price: number, pair: string): string {
  if (pair.startsWith("BTC")) {
    return price.toLocaleString("en-US", { maximumFractionDigits: 0 });
  }
  if (price >= 1000)
    return price.toLocaleString("en-US", { maximumFractionDigits: 0 });
  if (price >= 1)
    return price.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  return price.toLocaleString("en-US", {
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
  });
}

export function ChartModal({ signal, open, onClose }: ChartModalProps) {
  const isBuy = signal?.direction === Direction.buy;

  // Generate 20 simulated candles around the entry price
  const chartData = useMemo(() => {
    if (!signal) return [];
    const { entryPrice } = signal;
    const data: { candle: number; price: number }[] = [];
    let price = entryPrice * (1 + (Math.random() * 0.01 - 0.008));

    for (let i = 0; i < 20; i++) {
      const change = price * (Math.random() * 0.006 - 0.003);
      price = Math.max(price + change, price * 0.99);
      data.push({ candle: i + 1, price: Number(price.toFixed(6)) });
    }
    // Last candle snaps close to entry
    data[data.length - 1] = {
      candle: 20,
      price: Number(
        (entryPrice * (1 + (Math.random() * 0.001 - 0.0005))).toFixed(6),
      ),
    };
    return data;
  }, [signal]);

  if (!signal) return null;

  const slPct = (
    (Math.abs(signal.stopLoss - signal.entryPrice) / signal.entryPrice) *
    100
  ).toFixed(1);
  const tpPct = (
    (Math.abs(signal.takeProfit - signal.entryPrice) / signal.entryPrice) *
    100
  ).toFixed(1);

  // Build domain padding around entry/sl/tp
  const prices = [
    signal.entryPrice,
    signal.stopLoss,
    signal.takeProfit,
    ...chartData.map((d) => d.price),
  ];
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const padding = (maxPrice - minPrice) * 0.15;
  const yDomain = [minPrice - padding, maxPrice + padding];

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent
        className="p-0 border-0 max-w-[95vw] w-full sm:max-w-[480px] overflow-hidden rounded-2xl"
        style={{
          background: "oklch(0.15 0.014 240)",
          border: "1px solid oklch(0.26 0.02 240)",
        }}
        data-ocid="chart.dialog"
      >
        {/* Custom close */}
        <button
          type="button"
          onClick={onClose}
          data-ocid="chart.close_button"
          className="absolute right-3 top-3 z-50 w-8 h-8 rounded-full flex items-center justify-center
            text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          aria-label="Close chart"
        >
          <X size={16} />
        </button>

        <DialogHeader className="px-5 pt-5 pb-0">
          <div className="flex items-center gap-3 pr-8">
            {/* Pair name */}
            <span className="font-display font-extrabold text-foreground text-xl">
              {signal.pair}
            </span>
            {/* Direction badge */}
            <span
              className={[
                "px-2.5 py-0.5 rounded-full text-xs font-bold text-white",
                isBuy
                  ? "bg-[oklch(0.48_0.18_155)]"
                  : "bg-[oklch(0.52_0.22_22)]",
              ].join(" ")}
            >
              {isBuy ? "▲ BUY" : "▼ SELL"}
            </span>
            {/* Timeframe */}
            <span className="text-[11px] font-semibold text-muted-foreground border border-border rounded-full px-2 py-0.5">
              {signal.timeframe.toUpperCase()}
            </span>
          </div>
          <DialogTitle className="sr-only">
            {signal.pair} {isBuy ? "BUY" : "SELL"} Chart
          </DialogTitle>
        </DialogHeader>

        {/* Chart */}
        <div className="px-2 pt-4 pb-2">
          <ResponsiveContainer width="100%" height={220}>
            <LineChart
              data={chartData}
              margin={{ top: 8, right: 12, bottom: 0, left: 4 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="oklch(0.26 0.02 240)"
                vertical={false}
              />
              <XAxis
                dataKey="candle"
                tick={{ fill: "oklch(0.55 0.016 240)", fontSize: 10 }}
                axisLine={{ stroke: "oklch(0.26 0.02 240)" }}
                tickLine={false}
                tickFormatter={(v) => `C${v}`}
              />
              <YAxis
                domain={yDomain}
                tick={{ fill: "oklch(0.55 0.016 240)", fontSize: 9 }}
                axisLine={false}
                tickLine={false}
                width={56}
                tickFormatter={(v: number) => formatPrice(v, signal.pair)}
              />
              <Tooltip
                contentStyle={{
                  background: "oklch(0.19 0.018 240)",
                  border: "1px solid oklch(0.26 0.02 240)",
                  borderRadius: "8px",
                  color: "oklch(0.92 0.008 240)",
                  fontSize: 11,
                }}
                formatter={(value: number) => [
                  `$${formatPrice(value, signal.pair)}`,
                  "Price",
                ]}
                labelFormatter={(label) => `Candle ${label}`}
              />
              {/* Price line */}
              <Line
                type="monotone"
                dataKey="price"
                stroke="oklch(0.6 0.2 264)"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4, fill: "oklch(0.6 0.2 264)", strokeWidth: 0 }}
              />
              {/* Entry line */}
              <ReferenceLine
                y={signal.entryPrice}
                stroke="oklch(0.78 0.01 240)"
                strokeDasharray="5 3"
                strokeWidth={1.5}
                label={{
                  value: `Entry $${formatPrice(signal.entryPrice, signal.pair)}`,
                  fill: "oklch(0.78 0.01 240)",
                  fontSize: 10,
                  position: "insideTopRight",
                }}
              />
              {/* SL line */}
              <ReferenceLine
                y={signal.stopLoss}
                stroke="oklch(0.65 0.22 22)"
                strokeDasharray="5 3"
                strokeWidth={1.5}
                label={{
                  value: `SL -${slPct}%`,
                  fill: "oklch(0.65 0.22 22)",
                  fontSize: 10,
                  position: "insideTopRight",
                }}
              />
              {/* TP line */}
              <ReferenceLine
                y={signal.takeProfit}
                stroke="oklch(0.72 0.19 155)"
                strokeDasharray="5 3"
                strokeWidth={1.5}
                label={{
                  value: `TP +${tpPct}%`,
                  fill: "oklch(0.72 0.19 155)",
                  fontSize: 10,
                  position: "insideTopRight",
                }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Stats row */}
        <div
          className="grid grid-cols-3 gap-0 px-5 py-4"
          style={{ borderTop: "1px solid oklch(0.22 0.018 240)" }}
        >
          <div className="flex flex-col gap-0.5">
            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
              Entry
            </span>
            <span className="text-sm font-bold font-mono-data text-foreground">
              ${formatPrice(signal.entryPrice, signal.pair)}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
              Stop Loss
            </span>
            <span
              className="text-sm font-bold font-mono-data"
              style={{ color: "oklch(0.72 0.22 22)" }}
            >
              ${formatPrice(signal.stopLoss, signal.pair)}
            </span>
            <span
              className="text-[10px]"
              style={{ color: "oklch(0.72 0.22 22)" }}
            >
              -{slPct}% risk
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
              Take Profit
            </span>
            <span className="text-sm font-bold font-mono-data text-signal-buy">
              ${formatPrice(signal.takeProfit, signal.pair)}
            </span>
            <span className="text-[10px] text-signal-buy">
              +{tpPct}% reward
            </span>
          </div>
        </div>

        {/* RRR badge */}
        <div className="px-5 pb-5 flex items-center gap-3">
          <span
            className="px-3 py-1 rounded-full text-xs font-bold"
            style={{
              background: "oklch(0.6 0.2 264 / 0.15)",
              color: "oklch(0.7 0.2 264)",
              border: "1px solid oklch(0.6 0.2 264 / 0.3)",
            }}
          >
            RRR 3.0
          </span>
          <span
            className="px-3 py-1 rounded-full text-xs font-bold"
            style={{
              background: "oklch(0.75 0.18 84 / 0.12)",
              color: "oklch(0.78 0.18 84)",
              border: "1px solid oklch(0.75 0.18 84 / 0.3)",
            }}
          >
            1% Risk
          </span>
          <span className="ml-auto text-[11px] text-muted-foreground">
            Paper trading · Demo only
          </span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
