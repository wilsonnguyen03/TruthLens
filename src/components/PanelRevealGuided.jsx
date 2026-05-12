import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { VIDEO_PANEL_REVEAL_ORDER } from '../analysis/panelRevealOrder.js';
import {
  animateAuthenticityVerdictMetrics,
  animatePanelReveal,
  animateSourceIntentBiasBarsInPlace,
  animateTractionPlatformBarsInPlace,
} from '../analysis/panelStagedFill.js';
import { getGuidedPanelExplanation } from '../config/guidedPanelExplanations.js';
import { useAnalysis } from '../context/AnalysisContext.jsx';
import { useTypewriterText } from '../hooks/useTypewriterText.js';
import {
  findMainGridPanelSection,
  refreshPropagationMapAfterLayout,
  refreshSignalAnomalyPanelAfterLayout,
  TL_GUIDED_EXPAND_CLASS,
} from '../pages/DashboardBase.jsx';

/** Simulated OpenClaw-style unlock intervals for panels 1–4 (indices 0–3). */
const SIM_PANEL_UNLOCK_MS = 560;

const CHART_ANIM_MS = 1300;
const BAR_ANIM_MS = 2000;
const BAR_ROW_STAGGER_MS = 130;
const AUTH_ANIM_MS = 1300;

/**
 * Guided step-through: one main-grid panel at a time with plain-language copy.
 */
export default function PanelRevealGuided({ active: activeProp = true }) {
  const navigate = useNavigate();
  const { videoJobStatus, setRevealMode, setAnalysisInput } = useAnalysis();
  const [open, setOpen] = useState(true);
  const [stepIndex, setStepIndex] = useState(0);
  /** Highest step index the user may navigate to (linear reveal). */
  const [maxReachableIndex, setMaxReachableIndex] = useState(0);
  const leftSlotRef = useRef(null);
  const movedRef = useRef(/** @type {{ el: HTMLElement; parent: ParentNode; next: ChildNode | null } | null} */ (null));
  const cleanupAnimateRef = useRef(null);
  const appliedModelUnlockRef = useRef(false);

  const panelId = VIDEO_PANEL_REVEAL_ORDER[stepIndex] ?? VIDEO_PANEL_REVEAL_ORDER[0];
  const explanation = getGuidedPanelExplanation(panelId);
  const { visibleText: explanationVisible, isComplete: explanationTypedComplete } = useTypewriterText(
    explanation,
    activeProp && open,
    { msPerChar: 16, startDelayMs: 120 },
  );

  const restoreMoved = useCallback(() => {
    const m = movedRef.current;
    if (!m?.el?.parentNode) {
      movedRef.current = null;
      return;
    }
    try {
      m.el.classList.remove(TL_GUIDED_EXPAND_CLASS);
      const { el, parent, next } = m;
      if (next && next.parentNode === parent) {
        parent.insertBefore(el, next);
      } else {
        parent.appendChild(el);
      }
    } catch {
      /* ignore */
    }
    movedRef.current = null;
  }, []);

  const mountPanelInSlot = useCallback(
    (id) => {
      restoreMoved();
      const slot = leftSlotRef.current;
      const section = findMainGridPanelSection(id);
      if (!slot || !section) return false;
      const parent = section.parentNode;
      const next = section.nextSibling;
      movedRef.current = { el: section, parent, next };
      section.classList.add(TL_GUIDED_EXPAND_CLASS);
      slot.appendChild(section);
      try {
        window.dispatchEvent(new Event('tl-apmm-payload-refresh'));
      } catch {
        /* ignore */
      }
      // Re-fire once on the next tick so any React state flush from this same step
      // transition (e.g. videoJobPayload arriving) is picked up by the verdict panel.
      window.setTimeout(() => {
        try {
          window.dispatchEvent(new Event('tl-apmm-payload-refresh'));
        } catch {
          /* ignore */
        }
      }, 0);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          try {
            if (window.Chart?.getChart) {
              section.querySelectorAll('canvas').forEach((canvas) => {
                window.Chart.getChart(canvas)?.resize?.();
              });
            }
            if (id === 'map') {
              refreshPropagationMapAfterLayout(section);
            }
            if (id === 'variable') {
              refreshSignalAnomalyPanelAfterLayout(section);
            }
            window.dispatchEvent(new Event('resize'));
          } catch {
            /* ignore */
          }
        });
      });
      return true;
    },
    [restoreMoved],
  );

  useEffect(() => {
    if (!activeProp || !open) return undefined;
    document.documentElement.classList.add('tl-guided-reveal-active');
    return () => {
      document.documentElement.classList.remove('tl-guided-reveal-active');
    };
  }, [activeProp, open]);

  useEffect(() => {
    if (!activeProp || !open) return undefined;
    const timers = [];
    for (let i = 1; i <= 3; i += 1) {
      const tid = window.setTimeout(() => {
        setMaxReachableIndex((m) => Math.max(m, i));
      }, i * SIM_PANEL_UNLOCK_MS);
      timers.push(tid);
    }
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [activeProp, open]);

  useEffect(() => {
    if (videoJobStatus !== 'ready') {
      appliedModelUnlockRef.current = false;
      return;
    }
    if (appliedModelUnlockRef.current) return;
    appliedModelUnlockRef.current = true;
    setMaxReachableIndex(VIDEO_PANEL_REVEAL_ORDER.length - 1);
  }, [videoJobStatus]);

  useEffect(() => {
    if (!activeProp || !open) return undefined;
    let cancelled = false;
    const id = window.requestAnimationFrame(() =>
      window.requestAnimationFrame(() => {
        if (cancelled) return;
        const sid = VIDEO_PANEL_REVEAL_ORDER[stepIndex];
        if (sid) mountPanelInSlot(sid);
      }),
    );
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(id);
    };
  }, [stepIndex, activeProp, open, mountPanelInSlot]);

  useEffect(() => {
    cleanupAnimateRef.current?.();
    cleanupAnimateRef.current = null;
    if (!activeProp || !open) return undefined;
    const id = VIDEO_PANEL_REVEAL_ORDER[stepIndex];
    if (!id) return undefined;

    let cancelChartOrBars = null;
    let cancelAuth = null;
    let authTimer = null;

    if (id === 'sourceIntent') {
      let cancelledDefer = false;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (cancelledDefer) return;
            const sourceSection =
              movedRef.current?.el instanceof HTMLElement ? movedRef.current.el : findMainGridPanelSection('sourceIntent');
            const c1 = animateSourceIntentBiasBarsInPlace({
              section: sourceSection,
              durationMs: BAR_ANIM_MS,
              rowDelayMs: BAR_ROW_STAGGER_MS,
            });
            const c2 = animatePanelReveal('sourceIntent', { durationMs: CHART_ANIM_MS });
            cancelChartOrBars = () => {
              c1();
              c2();
            };
          });
        });
      });
      cancelChartOrBars = () => {
        cancelledDefer = true;
      };
    } else if (id === 'authenticity') {
      authTimer = window.setTimeout(() => {
        cancelAuth = animateAuthenticityVerdictMetrics({ durationMs: AUTH_ANIM_MS });
      }, 80);
    } else if (id === 'traction') {
      let cancelledDefer = false;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (cancelledDefer) return;
            const moved = movedRef.current?.el instanceof HTMLElement ? movedRef.current.el : null;
            const c1 = animateTractionPlatformBarsInPlace({ section: moved, durationMs: 1800, rowDelayMs: 110 });
            const c2 = animatePanelReveal('traction', { durationMs: CHART_ANIM_MS });
            cancelChartOrBars = () => {
              c1();
              c2();
            };
          });
        });
      });
      cancelChartOrBars = () => {
        cancelledDefer = true;
      };
    } else if (stepIndex <= 3) {
      cancelChartOrBars = animatePanelReveal(id, { durationMs: CHART_ANIM_MS });
    }

    cleanupAnimateRef.current = () => {
      if (authTimer != null) window.clearTimeout(authTimer);
      cancelChartOrBars?.();
      cancelAuth?.();
    };

    return () => {
      cleanupAnimateRef.current?.();
      cleanupAnimateRef.current = null;
    };
  }, [stepIndex, activeProp, open]);

  useEffect(
    () => () => {
      restoreMoved();
      cleanupAnimateRef.current?.();
      cleanupAnimateRef.current = null;
      document.documentElement.classList.remove('tl-guided-reveal-active');
    },
    [restoreMoved],
  );

  const handleSkipAll = useCallback(() => {
    cleanupAnimateRef.current?.();
    cleanupAnimateRef.current = null;
    restoreMoved();
    setRevealMode('allAtOnce');
    setAnalysisInput((prev) =>
      prev && typeof prev === 'object' ? { ...prev, revealMode: 'allAtOnce' } : prev,
    );
    navigate('/loading', { replace: true, state: { revealMode: 'allAtOnce' } });
  }, [restoreMoved, setRevealMode, setAnalysisInput, navigate]);

  const handleNext = useCallback(() => {
    if (stepIndex >= VIDEO_PANEL_REVEAL_ORDER.length - 1) {
      handleSkipAll();
      return;
    }
    const nextIdx = stepIndex + 1;
    if (nextIdx > maxReachableIndex) return;
    setStepIndex(nextIdx);
  }, [stepIndex, maxReachableIndex, handleSkipAll]);

  const handlePrev = useCallback(() => {
    if (stepIndex <= 0) return;
    setStepIndex(stepIndex - 1);
  }, [stepIndex]);

  useEffect(() => {
    if (!open || !activeProp) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleSkipAll();
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [open, activeProp, handleSkipAll]);

  if (!activeProp || !open) return null;

  const stepLabel = `Step ${stepIndex + 1} of ${VIDEO_PANEL_REVEAL_ORDER.length}`;
  const atModelGate = stepIndex === 3 && maxReachableIndex < 4;
  const nextDisabled = stepIndex >= VIDEO_PANEL_REVEAL_ORDER.length - 1 ? false : stepIndex + 1 > maxReachableIndex;
  const nextLockedForModel = atModelGate && nextDisabled && videoJobStatus === 'running';

  return (
    <div
      className="fixed inset-0 z-[13000] flex flex-col pointer-events-auto min-h-0"
      style={{
        background: 'rgba(2,6,23,0.82)',
        backdropFilter: 'blur(32px) saturate(0.55) brightness(0.92)',
        WebkitBackdropFilter: 'blur(32px) saturate(0.55) brightness(0.92)',
        boxShadow: 'inset 0 0 100px rgba(0,0,0,0.35)',
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="tl-panel-reveal-title"
    >
      <div className="flex-1 min-h-0 flex flex-col justify-start pt-3 pb-4 px-4 lg:px-8 max-w-[1400px] mx-auto w-full">
        <div className="text-[10px] uppercase tracking-wider text-gray-500 mb-2 shrink-0 text-center lg:text-left">
          {stepLabel}
        </div>
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-6 lg:gap-8 items-stretch lg:items-start justify-center">
          <div
            className={
              panelId === 'detection'
                ? 'w-full flex-1 min-w-0 lg:max-w-[min(100%,900px)] flex flex-col items-stretch'
                : 'w-full flex-1 min-w-0 lg:max-w-[min(100%,720px)] flex flex-col items-stretch'
            }
          >
            <div
              ref={leftSlotRef}
              className={
                panelId === 'detection'
                  ? 'w-full flex-1 min-h-[260px] overflow-visible flex items-start justify-center'
                  : 'w-full flex-1 min-h-[260px] rounded-lg border border-white/10 bg-background-900/40 overflow-auto shadow-2xl shadow-black/50 flex items-start justify-center'
              }
            />
          </div>
          <div className="w-full lg:w-[28rem] lg:max-w-md shrink-0 flex flex-col gap-3 min-h-0 border-t lg:border-t-0 lg:border-l border-white/10 lg:pl-8 pt-6 lg:pt-0">
            <h2 id="tl-panel-reveal-title" className="font-heading text-sm text-gray-300 uppercase tracking-wider shrink-0">
              What you are seeing
            </h2>
            {atModelGate && videoJobStatus === 'running' && (
              <p className="text-xs text-amber-200/90 shrink-0">
                Frame analysis is still running — stay on this step or explore the chart; Next unlocks when the model
                finishes.
              </p>
            )}
            <div className="min-h-0 max-h-[min(78vh,720px)] lg:max-h-[min(82vh,820px)] overflow-y-auto overflow-x-hidden rounded-md border border-white/10 bg-background-900/25 px-3 py-2.5">
              <p className="text-sm sm:text-base text-gray-100 leading-relaxed whitespace-pre-wrap">
                {explanationVisible}
                {!explanationTypedComplete && (
                  <span
                    className="inline-block w-[2px] h-[1em] align-[-0.05em] bg-neon-cyan/90 ml-0.5 animate-pulse"
                    aria-hidden
                  />
                )}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 pt-2 shrink-0">
              <button
                type="button"
                disabled={stepIndex === 0}
                className="px-4 py-2.5 rounded-md text-sm font-medium border border-white/20 text-gray-200 hover:bg-white/5 transition-colors disabled:opacity-30 disabled:pointer-events-none"
                onClick={handlePrev}
              >
                Previous panel
              </button>
              <button
                type="button"
                disabled={nextDisabled}
                className="px-4 py-2.5 rounded-md text-sm font-medium bg-neon-cyan/20 border border-neon-cyan/50 text-neon-cyan hover:bg-neon-cyan/30 transition-colors disabled:opacity-40 disabled:pointer-events-none"
                onClick={handleNext}
              >
                {stepIndex >= VIDEO_PANEL_REVEAL_ORDER.length - 1
                  ? 'Finish'
                  : nextLockedForModel
                    ? 'Next panel (processing…)'
                    : 'Next panel'}
              </button>
              <button
                type="button"
                className="px-4 py-2.5 rounded-md text-sm font-medium border border-white/15 text-gray-300 hover:bg-white/5 transition-colors"
                onClick={handleSkipAll}
              >
                Skip all — show dashboard
              </button>
            </div>
            {nextLockedForModel && (
              <p className="text-[11px] text-gray-400 leading-snug">
                Processing video frames — the next step unlocks automatically when analysis finishes.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
