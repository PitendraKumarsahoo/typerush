import React, { useEffect, useRef, useState } from 'react';
import { ChevronsRight, Ghost, Trophy } from 'lucide-react';

export interface OvertakeNotification {
  id: number;
  rivalName: string;
  paint: string;
  isGhost: boolean;
  leadMeters: number;
  newRank: number;
  wpm: number;
}

interface OvertakeBannerProps {
  notification: OvertakeNotification | null;
  animationsEnabled?: boolean;
  onDismiss?: (id: number) => void;
}

export const OvertakeBanner: React.FC<OvertakeBannerProps> = ({
  notification,
  animationsEnabled = true,
  onDismiss,
}) => {
  const [rendered, setRendered] = useState<OvertakeNotification | null>(notification);
  const [springState, setSpringState] = useState({ xPct: 120, scale: 0.94, opacity: 0 });
  const physRef = useRef({ x: 120, v: 0, target: 120, exiting: false });
  const rafRef = useRef<number | null>(null);
  const dismissTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!notification) return;

    setRendered(notification);

    if (dismissTimerRef.current !== null) {
      window.clearTimeout(dismissTimerRef.current);
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
    }

    const prefersReduced =
      !animationsEnabled ||
      (typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    if (prefersReduced) {
      setSpringState({ xPct: 0, scale: 1, opacity: 1 });
      dismissTimerRef.current = window.setTimeout(() => {
        setRendered(null);
        onDismiss?.(notification.id);
      }, 2400);
      return () => {
        if (dismissTimerRef.current !== null) window.clearTimeout(dismissTimerRef.current);
      };
    }

    // Damped harmonic spring physics: slide in from off-right with natural overshoot & settle
    physRef.current = { x: 118, v: -40, target: 0, exiting: false };
    let lastTs = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.004, (now - lastTs) / 1000));
      lastTs = now;

      const p = physRef.current;
      const stiffness = p.exiting ? 280 : 390;
      const damping = p.exiting ? 28 : 21;

      const force = -stiffness * (p.x - p.target) - damping * p.v;
      p.v += force * dt;
      p.x += p.v * dt;

      const opacity = Math.max(0, Math.min(1, 1 - Math.max(0, p.x) / 96));
      const scale = 1 + Math.max(-0.04, Math.min(0.05, -p.v * 0.00011));

      setSpringState({ xPct: p.x, scale, opacity });

      if (p.exiting && p.x > 112) {
        setRendered(null);
        onDismiss?.(notification.id);
        return;
      }

      const settled = Math.abs(p.x - p.target) < 0.08 && Math.abs(p.v) < 0.4;
      if (settled) {
        p.x = p.target;
        p.v = 0;
        setSpringState({
          xPct: p.target,
          scale: 1,
          opacity: p.exiting ? 0 : 1,
        });
        rafRef.current = null;
        return;
      }

      rafRef.current = window.requestAnimationFrame(step);
    };

    rafRef.current = window.requestAnimationFrame(step);

    dismissTimerRef.current = window.setTimeout(() => {
      physRef.current.exiting = true;
      physRef.current.target = 124;
      lastTs = performance.now();
      if (rafRef.current === null) {
        rafRef.current = window.requestAnimationFrame(step);
      }
    }, 2600);

    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (dismissTimerRef.current !== null) {
        window.clearTimeout(dismissTimerRef.current);
        dismissTimerRef.current = null;
      }
    };
  }, [notification, animationsEnabled, onDismiss]);

  if (!rendered) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none z-30 flex justify-end"
      style={{
        transform: `translate3d(${springState.xPct}%, 0, 0) scale(${springState.scale})`,
        opacity: springState.opacity,
        willChange: 'transform, opacity',
      }}
    >
      <div className="relative overflow-hidden rounded-xl border border-emerald-400/50 bg-slate-950/95 px-4 py-2.5 shadow-[0_12px_30px_rgba(16,185,129,0.28)] backdrop-blur-md flex items-center gap-3 max-w-sm">
        <div
          className="absolute left-0 top-0 bottom-0 w-1.5"
          style={{ backgroundColor: rendered.paint }}
        />

        <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center text-emerald-300 shrink-0 ml-1">
          {rendered.isGhost ? (
            <Ghost className="w-4 h-4" />
          ) : (
            <ChevronsRight className="w-5 h-5" />
          )}
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-400">
            <span>{rendered.isGhost ? 'Ghost Overtaken' : 'Position Gained'}</span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-amber-300">
              <Trophy className="w-3 h-3" />
              P{rendered.newRank}
            </span>
          </div>
          <div className="text-sm font-semibold text-white truncate">
            Passed {rendered.rivalName}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-slate-300">
            +{rendered.leadMeters}m ahead · {rendered.wpm} WPM
          </div>
        </div>
      </div>
    </div>
  );
};
