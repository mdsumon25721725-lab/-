import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  TrendingUp,
  TrendingDown,
  RefreshCw,
  AlertCircle,
  Activity,
} from 'lucide-react';
import type {
  MarketCandle,
  MarketSymbol,
  MarketTicker,
  TradePosition,
  UserAccount,
} from '../types/marketplace';
import { formatBdt, formatUsd } from '../utils/validation';

interface MarketTradingViewProps {
  user: UserAccount;
  positions: TradePosition[];
  onOpenPosition: (payload: {
    symbol: MarketSymbol;
    price: number;
    investUsd: number;
  }) => void;
  onClosePosition: (positionId: string, exitPrice: number) => void;
}

const INTERVALS = ['1m', '5m', '15m', '1h', '4h', '1d'] as const;

function formatAssetPrice(price: number): string {
  if (!Number.isFinite(price) || price <= 0) return '—';
  if (price >= 1000) return `$${price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return `$${price.toFixed(2)}`;
}

export function MarketTradingView({
  user,
  positions,
  onOpenPosition,
  onClosePosition,
}: MarketTradingViewProps) {
  const [tickers, setTickers] = useState<MarketTicker[]>([]);
  const [selectedSymbol, setSelectedSymbol] = useState<MarketSymbol>('PAXGUSDT');
  const [interval, setIntervalState] = useState<(typeof INTERVALS)[number]>('15m');
  const [candles, setCandles] = useState<MarketCandle[]>([]);
  const [loadingTickers, setLoadingTickers] = useState(true);
  const [loadingChart, setLoadingChart] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const [investUsd, setInvestUsd] = useState('1.00');
  const [tradeError, setTradeError] = useState<string | null>(null);

  const fetchTickers = async () => {
    try {
      const resp = await fetch('/api/market/live');
      const data = await resp.json();
      if (!resp.ok || !Array.isArray(data.tickers)) {
        throw new Error(data.error || 'রিয়েল-টাইম মার্কেট ডাটা পাওয়া যায়নি।');
      }
      setTickers(data.tickers);
      setUpdatedAt(data.updatedAt || new Date().toISOString());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'মার্কেট সংযোগে সমস্যা হয়েছে।');
    } finally {
      setLoadingTickers(false);
    }
  };

  const fetchCandles = async (sym: MarketSymbol, iv: string) => {
    setLoadingChart(true);
    try {
      const resp = await fetch(`/api/market/klines?symbol=${sym}&interval=${iv}&limit=48`);
      const data = await resp.json();
      if (!resp.ok || !Array.isArray(data.candles)) {
        throw new Error(data.error || 'চার্ট ডাটা লোড হয়নি।');
      }
      setCandles(data.candles);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'চার্ট লোড করা যায়নি।');
    } finally {
      setLoadingChart(false);
    }
  };

  useEffect(() => {
    void fetchTickers();
    const timer = window.setInterval(() => {
      void fetchTickers();
    }, 4000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    void fetchCandles(selectedSymbol, interval);
    const timer = window.setInterval(() => {
      void fetchCandles(selectedSymbol, interval);
    }, 15000);
    return () => window.clearInterval(timer);
  }, [selectedSymbol, interval]);

  const activeTicker = useMemo(
    () => tickers.find((t) => t.symbol === selectedSymbol) ?? null,
    [tickers, selectedSymbol],
  );

  const chartBounds = useMemo(() => {
    if (candles.length === 0) return { min: 0, max: 1 };
    let min = Infinity;
    let max = -Infinity;
    for (const c of candles) {
      if (c.low < min) min = c.low;
      if (c.high > max) max = c.high;
    }
    const pad = Math.max((max - min) * 0.08, max * 0.0005);
    return { min: min - pad, max: max + pad };
  }, [candles]);

  const myOpenPositions = positions.filter((p) => p.userId === user.id && p.status === 'open');
  const myClosedPositions = positions
    .filter((p) => p.userId === user.id && p.status === 'closed')
    .slice(0, 12);
  const availableTradeBalance = Math.max(0, user.earningBalance + user.depositBalance);

  const handleBuy = (e: FormEvent) => {
    e.preventDefault();
    setTradeError(null);
    if (!activeTicker || activeTicker.lastPrice <= 0) {
      setTradeError('লাইভ মার্কেট দাম লোড হওয়ার পর চেষ্টা করুন।');
      return;
    }
    const amt = Number(investUsd);
    if (!Number.isFinite(amt) || amt < 0.25) {
      setTradeError('সর্বনিম্ন ট্রেড $0.25 (৳২৫)।');
      return;
    }
    if (amt > availableTradeBalance + 1e-6) {
      setTradeError('ওয়ালেটে পর্যাপ্ত ব্যালেন্স নেই (ডিপোজিট বা আর্নিং)।');
      return;
    }
    onOpenPosition({
      symbol: selectedSymbol,
      price: activeTicker.lastPrice,
      investUsd: Math.round(amt * 100) / 100,
    });
  };

  const hoveredCandle = hoverIdx !== null && candles[hoverIdx] ? candles[hoverIdx] : null;
  const svgW = 760;
  const svgH = 290;
  const padX = 14;
  const padY = 18;
  const innerW = svgW - padX * 2;
  const innerH = svgH - padY * 2;
  const priceToY = (p: number) => {
    const span = Math.max(chartBounds.max - chartBounds.min, 1e-9);
    return padY + innerH - ((p - chartBounds.min) / span) * innerH;
  };

  return (
    <div className="space-y-6 animate-kp-in font-bn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
            <Activity className="w-3.5 h-3.5" />
            <span>রিয়েল-টাইম লাইভ মার্কেট (Binance পাবলিক ফিড · ফ্রি)</span>
          </div>
          <h2 className="font-display text-2xl font-bold text-slate-950 tracking-tight mt-0.5">
            গোল্ড, বিটকয়েন, ইথেরিয়াম ও সোলানা ট্রেডিং
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            দাম প্রতি ৪ সেকেন্ডে আসল আন্তর্জাতিক বাজার থেকে আপডেট হয়। কোনো ফেক বা বানানো দাম ব্যবহার করা হয়নি।
            {updatedAt && (
              <span className="ml-1.5 font-mono text-slate-400">
                ({new Date(updatedAt).toLocaleTimeString('bn-BD')})
              </span>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            void fetchTickers();
            void fetchCandles(selectedSymbol, interval);
          }}
          className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1.5 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingTickers ? 'animate-spin' : ''}`} />
          <span>রিফ্রেশ</span>
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* 4 Live Asset Ticker Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {tickers.length === 0 && loadingTickers
          ? [0, 1, 2, 3].map((i) => (
              <div key={i} className="kp-card rounded-2xl p-5 animate-pulse h-28 bg-slate-100/70" />
            ))
          : tickers.map((t) => {
              const active = t.symbol === selectedSymbol;
              const up = t.priceChangePercent >= 0;
              return (
                <button
                  key={t.symbol}
                  type="button"
                  onClick={() => setSelectedSymbol(t.symbol)}
                  className={`text-left rounded-2xl p-5 transition-all border ${
                    active
                      ? 'kp-dark-grid text-white border-slate-800 shadow-[0_20px_42px_-20px_rgba(11,18,32,0.65)] -translate-y-0.5'
                      : 'kp-card kp-card-hover text-slate-950'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-xs font-bold ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                      {t.shortLabel} · {t.nameBn.split(' ')[0]}
                    </span>
                    <span
                      className={`inline-flex items-center gap-0.5 text-xs font-mono font-bold tabular-nums ${
                        up
                          ? active
                            ? 'text-emerald-400'
                            : 'text-emerald-700'
                          : active
                            ? 'text-rose-400'
                            : 'text-rose-700'
                      }`}
                    >
                      {up ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                      {up ? '+' : ''}
                      {t.priceChangePercent.toFixed(2)}%
                    </span>
                  </div>
                  <p className="font-mono text-2xl font-extrabold tabular-nums mt-2 tracking-tight">
                    {formatAssetPrice(t.lastPrice)}
                  </p>
                  <p className={`text-[11px] font-mono tabular-nums mt-1 ${active ? 'text-slate-400' : 'text-slate-500'}`}>
                    H: {formatAssetPrice(t.highPrice)} · L: {formatAssetPrice(t.lowPrice)}
                  </p>
                </button>
              );
            })}
      </div>

      {/* Main Trading Terminal: Candlestick Chart + Order Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Candlestick Terminal */}
        <div className="lg:col-span-8 kp-dark-grid text-white rounded-3xl border border-slate-800 overflow-hidden shadow-[0_24px_56px_-26px_rgba(11,18,32,0.72)]">
          <div className="px-5 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-white">
                {activeTicker?.nameBn || selectedSymbol}
              </p>
              <p className="font-mono text-xs text-slate-400 tabular-nums mt-0.5">
                {hoveredCandle
                  ? `O: ${formatAssetPrice(hoveredCandle.open)}  H: ${formatAssetPrice(hoveredCandle.high)}  L: ${formatAssetPrice(hoveredCandle.low)}  C: ${formatAssetPrice(hoveredCandle.close)}`
                  : activeTicker
                    ? `লাইভ দাম: ${formatAssetPrice(activeTicker.lastPrice)} · ২৪ ঘণ্টা ভলিউম: ${activeTicker.volume.toLocaleString('en-US', { maximumFractionDigits: 1 })}`
                    : 'লোড হচ্ছে...'}
              </p>
            </div>
            <div className="flex items-center gap-1">
              {INTERVALS.map((iv) => (
                <button
                  key={iv}
                  type="button"
                  onClick={() => setIntervalState(iv)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition-colors ${
                    interval === iv
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-400 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {iv}
                </button>
              ))}
            </div>
          </div>

          <div className="p-4">
            {loadingChart && candles.length === 0 ? (
              <div className="h-[290px] flex items-center justify-center text-xs text-slate-400">
                রিয়েল-টাইম ক্যান্ডেলস্টিক চার্ট লোড হচ্ছে...
              </div>
            ) : (
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full h-[290px] select-none"
                onMouseLeave={() => setHoverIdx(null)}
              >
                {/* Gridlines */}
                {[0.2, 0.4, 0.6, 0.8].map((frac) => {
                  const y = padY + innerH * frac;
                  const priceLabel =
                    chartBounds.max - (chartBounds.max - chartBounds.min) * frac;
                  return (
                    <g key={frac}>
                      <line
                        x1={padX}
                        y1={y}
                        x2={svgW - padX}
                        y2={y}
                        stroke="rgba(255,255,255,0.08)"
                        strokeDasharray="4 4"
                      />
                      <text
                        x={svgW - padX}
                        y={y - 4}
                        textAnchor="end"
                        fill="rgba(148,163,184,0.8)"
                        fontSize="10"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {formatAssetPrice(priceLabel)}
                      </text>
                    </g>
                  );
                })}

                {/* Candles */}
                {candles.map((c, idx) => {
                  const step = innerW / Math.max(1, candles.length);
                  const cx = padX + idx * step + step / 2;
                  const bodyW = Math.max(3, Math.min(11, step * 0.62));
                  const bull = c.close >= c.open;
                  const color = bull ? '#10B981' : '#F43F5E';
                  const yHigh = priceToY(c.high);
                  const yLow = priceToY(c.low);
                  const yOpen = priceToY(c.open);
                  const yClose = priceToY(c.close);
                  const top = Math.min(yOpen, yClose);
                  const bodyH = Math.max(1.5, Math.abs(yOpen - yClose));
                  return (
                    <g
                      key={c.openTime}
                      onMouseEnter={() => setHoverIdx(idx)}
                      className="cursor-crosshair"
                    >
                      <rect
                        x={padX + idx * step}
                        y={padY}
                        width={step}
                        height={innerH}
                        fill={hoverIdx === idx ? 'rgba(255,255,255,0.06)' : 'transparent'}
                      />
                      <line
                        x1={cx}
                        y1={yHigh}
                        x2={cx}
                        y2={yLow}
                        stroke={color}
                        strokeWidth="1.5"
                      />
                      <rect
                        x={cx - bodyW / 2}
                        y={top}
                        width={bodyW}
                        height={bodyH}
                        rx="1"
                        fill={color}
                      />
                    </g>
                  );
                })}

                {/* Live Price Dashed Line */}
                {activeTicker && activeTicker.lastPrice > 0 && (
                  <line
                    x1={padX}
                    y1={priceToY(activeTicker.lastPrice)}
                    x2={svgW - padX}
                    y2={priceToY(activeTicker.lastPrice)}
                    stroke="#34D399"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />
                )}
              </svg>
            )}
          </div>
        </div>

        {/* Order Execution Panel */}
        <form onSubmit={handleBuy} className="lg:col-span-4 kp-card rounded-3xl p-6 space-y-4">
          <div>
            <p className="text-xs font-semibold text-emerald-700">স্পট অর্ডার (রিয়েল দামে)</p>
            <h3 className="font-display text-lg font-bold text-slate-950 mt-0.5">
              {activeTicker?.shortLabel || 'GOLD'} কিনুন
            </h3>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">
              ব্যবহারযোগ্য ব্যালেন্স: <strong className="font-mono text-slate-900">{formatUsd(availableTradeBalance)} ({formatBdt(availableTradeBalance)})</strong>
            </p>
          </div>

          {tradeError && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{tradeError}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              বিনিয়োগের পরিমাণ (USD)
            </label>
            <input
              type="number"
              step="0.1"
              min="0.25"
              value={investUsd}
              onChange={(e) => setInvestUsd(e.target.value)}
              className="kp-input w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-slate-50/70 font-mono text-sm tabular-nums"
            />
            <div className="grid grid-cols-4 gap-1.5 mt-2">
              {['0.50', '1.00', '2.00', '5.00'].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setInvestUsd(val)}
                  className="py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-mono font-bold text-slate-700"
                >
                  ${val}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-1.5 text-xs tabular-nums">
            <div className="flex items-center justify-between text-slate-600">
              <span>বর্তমান লাইভ দাম</span>
              <span className="font-mono font-bold text-slate-950">
                {activeTicker ? formatAssetPrice(activeTicker.lastPrice) : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-600">
              <span>আনুমানিক পরিমাণ</span>
              <span className="font-mono font-bold text-slate-950">
                {activeTicker && activeTicker.lastPrice > 0
                  ? ((Number(investUsd) || 0) / activeTicker.lastPrice).toFixed(6)
                  : '—'}{' '}
                {activeTicker?.shortLabel || ''}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-600">
              <span>বাংলাদেশি টাকায়</span>
              <span className="font-mono font-bold text-emerald-700">
                {formatBdt(Number(investUsd) || 0)}
              </span>
            </div>
          </div>

          <button
            type="submit"
            className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white text-sm font-bold transition-all shadow-[0_8px_20px_-8px_rgba(5,150,105,0.55)]"
          >
            {activeTicker?.shortLabel || ''} কিনুন (রিয়েল দামে)
          </button>

          <p className="text-[11px] text-slate-500 leading-relaxed">
            নোট: দামগুলো সম্পূর্ণ রিয়েল-টাইমে Binance পাবলিক মার্কেট থেকে নেওয়া হয়; লাভ-লোকসান আপনার ওয়ালেটের ডিপোজিট/আর্নিং ব্যালেন্সে হিসাব হয়।
          </p>
        </form>
      </div>

      {/* Open Positions */}
      <div className="kp-card rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-display text-base font-bold text-slate-950">
            চলমান পজিশন ({myOpenPositions.length})
          </h3>
        </div>
        {myOpenPositions.length === 0 ? (
          <div className="px-6 py-10 text-center text-xs text-slate-500">
            এখনো কোনো ওপেন পজিশন নেই। উপরের চার্ট দেখে গোল্ড, বিটকয়েন, ইথেরিয়াম বা সোলানা কিনুন।
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50/80 text-xs text-slate-500 border-b border-slate-100">
                <tr>
                  <th className="text-left px-6 py-3">অ্যাসেট</th>
                  <th className="text-right px-4 py-3">কেনা দাম</th>
                  <th className="text-right px-4 py-3">লাইভ দাম</th>
                  <th className="text-right px-4 py-3">বিনিয়োগ</th>
                  <th className="text-right px-4 py-3">লাভ/লোকসান</th>
                  <th className="text-right px-6 py-3">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {myOpenPositions.map((pos) => {
                  const t = tickers.find((tk) => tk.symbol === pos.symbol);
                  const livePrice = t?.lastPrice ?? pos.entryPrice;
                  const pnlUsd = (livePrice - pos.entryPrice) * pos.quantity;
                  const up = pnlUsd >= 0;
                  return (
                    <tr key={pos.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-3.5 font-bold text-slate-950">
                        {t?.shortLabel || pos.symbol}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums">
                        {formatAssetPrice(pos.entryPrice)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs font-bold tabular-nums">
                        {formatAssetPrice(livePrice)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums">
                        {formatUsd(pos.investedUsd)}
                      </td>
                      <td
                        className={`px-4 py-3.5 text-right font-mono text-xs font-bold tabular-nums ${
                          up ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {up ? '+' : ''}
                        {formatUsd(pnlUsd, 3)}
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => onClosePosition(pos.id, livePrice)}
                          className="px-3 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 text-white text-xs font-bold"
                        >
                          বিক্রি করুন
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Closed Trades */}
      {myClosedPositions.length > 0 && (
        <div className="kp-card rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h3 className="font-display text-sm font-bold text-slate-950">সম্পন্ন ট্রেড ইতিহাস</h3>
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {myClosedPositions.map((pos) => {
              const pnl = pos.pnlUsd ?? 0;
              return (
                <div key={pos.id} className="px-6 py-3 flex items-center justify-between tabular-nums">
                  <span className="font-semibold text-slate-900">
                    {pos.symbol.replace('USDT', '')} · {formatAssetPrice(pos.entryPrice)} → {formatAssetPrice(pos.exitPrice ?? pos.entryPrice)}
                  </span>
                  <span className={`font-mono font-bold ${pnl >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {pnl >= 0 ? '+' : ''}
                    {formatUsd(pnl, 3)} ({formatBdt(pnl)})
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
