'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

/** `at` is what to point at: the first of these that is showing. */
export type Stop = { path: string; at: string; title: string; text: string };
const START = 'start-tour', GAP = 14;
export const startTour = () => window.dispatchEvent(new Event(START));

/** A few steps that point at the real page. It offers once, on a first visit.
 *  The page still works underneath, so people can try the thing it points at.
 *  Nothing moves on by itself, and Escape leaves. */
export default function Tour({ name, hello, steps }: { name: string; hello: { title: string; text: string }; steps: Stop[] }) {
  const [at, setAt] = useState<number | null>(null); // -1 is the welcome
  const [ring, setRing] = useState<DOMRect | null>(null), [spot, setSpot] = useState({ left: 0, top: 0 });
  const card = useRef<HTMLDivElement>(null), head = useRef<HTMLHeadingElement>(null), from = useRef<HTMLElement | null>(null);
  const path = usePathname().replace(/\/$/, '') || '/', router = useRouter();
  const step = at !== null && at >= 0 ? steps[at] : null;

  useEffect(() => {
    try { if (!localStorage.getItem(`${name}.tour`)) setAt(-1); } catch { /* blocked: don't nag on every page */ }
    const again = () => { from.current = document.activeElement as HTMLElement; setAt(0); };
    window.addEventListener(START, again);
    return () => window.removeEventListener(START, again);
  }, [name]);
  const leave = useCallback(() => {
    setAt(null);
    try { localStorage.setItem(`${name}.tour`, 'seen'); } catch { /* fine */ }
    (from.current?.isConnected ? from.current : document.getElementById('main'))?.focus();
  }, [name]);
  useEffect(() => { if (step && step.path !== path) router.push(step.path); }, [step, path, router]);
  useEffect(() => {
    if (at === null) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') leave(); };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [at, leave]);

  useLayoutEffect(() => {
    if (at === null) return;
    const ready = !step || step.path === path, target = step && ready ? step.at.split(', ').flatMap((q) => [...document.querySelectorAll<HTMLElement>(q)]).find((e) => e.getClientRects().length) : undefined;
    target?.scrollIntoView({ block: 'center' });
    const place = () => {
      const r = target?.getBoundingClientRect(), c = card.current!.getBoundingClientRect(), w = innerWidth, h = innerHeight;
      const seen = r && r.width ? r : null;
      setRing(seen);
      const keep = (x: number, max: number) => Math.max(16, Math.min(x, max - 16));
      if (!seen) { setSpot({ left: (w - c.width) / 2, top: step ? h - c.height - 16 : (h - c.height) / 2 }); return; }
      const top = keep(seen.top + seen.height / 2 - c.height / 2, h - c.height), left = keep(seen.left + seen.width / 2 - c.width / 2, w - c.width);
      // Beside it if there is room, so what it points at stays in view.
      setSpot(seen.right + GAP + c.width < w - 8 ? { left: seen.right + GAP, top } : seen.left - GAP - c.width > 8 ? { left: seen.left - GAP - c.width, top }
        : seen.bottom + GAP + c.height < h - 8 ? { left, top: seen.bottom + GAP } : seen.top - GAP - c.height > 8 ? { left, top: seen.top - GAP - c.height } : { left, top: h - c.height - 16 });
    };
    place();
    if (ready) head.current?.focus();
    addEventListener('resize', place);
    addEventListener('scroll', place, true);
    return () => { removeEventListener('resize', place); removeEventListener('scroll', place, true); };
  }, [at, step, path]);

  if (at === null) return null;
  const last = at === steps.length - 1;
  return (
    <>
      {ring ? <div className="ring" style={{ left: ring.left, top: ring.top, width: ring.width, height: ring.height }} /> : <div className="veil" />}
      <div className="tour" ref={card} role="dialog" aria-labelledby="tour-h" aria-describedby="tour-p" data-hello={step ? undefined : ''} style={spot}>
        <h2 id="tour-h" ref={head} tabIndex={-1}>{step?.title ?? hello.title}</h2>
        <p id="tour-p">{step?.text ?? hello.text}</p>
        <div className="row">
          {step ? <><span>{at + 1} of {steps.length}</span>
            {last ? null : <button type="button" className="link" onClick={leave}>Skip</button>}
            {at ? <button type="button" className="btn quiet small" onClick={() => setAt(at - 1)}>Back</button> : null}
            <button type="button" className="btn small main" onClick={() => (last ? leave() : setAt(at + 1))}>{last ? 'Done' : 'Next'}</button></>
            : <><button type="button" className="btn main" onClick={() => setAt(0)}>Show me</button><button type="button" className="btn quiet" onClick={leave}>I’ll look around</button></>}
        </div>
      </div>
    </>
  );
}
