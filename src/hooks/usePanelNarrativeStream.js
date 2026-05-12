import { useCallback, useEffect, useMemo, useState } from 'react';

import { IS_MOCK_MODE } from '../config/mockMode.js';
import { getMockNarrative } from '../config/mockNarratives.js';

const STREAM_URL = '/api/narrate/panel-stream';
const MOCK_TYPE_INTERVAL_MS = 24;
const MOCK_CHARS_PER_TICK = 12;

/**
 * Streams panel explanation tokens from POST /api/narrate/panel-stream (SSE).
 * @param {string} panelId
 * @param {Record<string, unknown>|null} payload
 * @param {boolean} enabled
 * @param {{ revealStepIndex?: number|null, contextImages?: string[]|null }} [options]
 */
export function usePanelNarrativeStream(panelId, payload, enabled, options = {}) {
  const { revealStepIndex = null, contextImages = null } = options;
  const [text, setText] = useState('');
  /** @type {'idle'|'streaming'|'done'|'error'} */
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState(null);
  const [nonce, setNonce] = useState(0);

  const payloadJson = useMemo(
    () => (payload === null || payload === undefined ? 'null' : JSON.stringify(payload)),
    [payload],
  );

  const streamExtrasKey = useMemo(
    () =>
      JSON.stringify({
        step: revealStepIndex,
        nimg: contextImages?.length || 0,
        imgHash: contextImages?.length ? String(contextImages[0]).slice(0, 80) : '',
      }),
    [revealStepIndex, contextImages],
  );

  const restart = useCallback(() => {
    setNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!enabled || !panelId) {
      setStatus('idle');
      return undefined;
    }

    setText('');
    setError(null);
    setStatus('streaming');

    // Mock mode: skip the SSE fetch entirely and type out a canned line for
    // the panel so the loading overlay still feels alive without a backend.
    if (IS_MOCK_MODE) {
      const full = getMockNarrative(panelId);
      if (!full) {
        setStatus('done');
        return undefined;
      }
      let i = 0;
      const iv = window.setInterval(() => {
        i = Math.min(full.length, i + MOCK_CHARS_PER_TICK);
        setText(full.slice(0, i));
        if (i >= full.length) {
          window.clearInterval(iv);
          setStatus('done');
        }
      }, MOCK_TYPE_INTERVAL_MS);
      return () => {
        window.clearInterval(iv);
      };
    }

    const ac = new AbortController();
    let cancelled = false;

    const bodyPayload = payloadJson === 'null' ? null : JSON.parse(payloadJson);

    (async () => {
      try {
        const body = {
          panel_id: panelId,
          payload: bodyPayload,
          ...(revealStepIndex != null ? { reveal_step_index: revealStepIndex } : {}),
          ...(contextImages?.length ? { context_images: contextImages } : {}),
        };
        const res = await fetch(STREAM_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
          body: JSON.stringify(body),
          signal: ac.signal,
        });
        if (!res.ok || !res.body) {
          if (!cancelled) {
            setError(`Request failed (${res.status})`);
            setStatus('error');
          }
          return;
        }
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buffer = '';
        let sawDone = false;
        while (!cancelled) {
          const { value: chunk, done: rd } = await reader.read();
          if (rd) break;
          buffer += dec.decode(chunk, { stream: true });
          for (;;) {
            const i = buffer.indexOf('\n\n');
            if (i < 0) break;
            const block = buffer.slice(0, i);
            buffer = buffer.slice(i + 2);
            for (const line of block.split('\n')) {
              if (!line.startsWith('data:')) continue;
              const raw = line.slice(5).trim();
              if (!raw) continue;
              let j;
              try {
                j = JSON.parse(raw);
              } catch {
                continue;
              }
              if (j.error && !cancelled) {
                setError(String(j.error));
                setStatus('error');
              }
              if (j.token && !cancelled) setText((t) => t + j.token);
              if (j.done) {
                sawDone = true;
                if (!cancelled) setStatus('done');
              }
            }
          }
        }
        if (!cancelled && !sawDone) setStatus((s) => (s === 'error' ? s : 'done'));
      } catch (e) {
        if (e?.name === 'AbortError' || cancelled) return;
        setError(String(e?.message || e));
        setStatus('error');
      }
    })();

    return () => {
      cancelled = true;
      ac.abort();
    };
  }, [panelId, payloadJson, enabled, nonce, streamExtrasKey]);

  return { text, status, error, restart };
}
