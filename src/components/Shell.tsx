'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { useStore } from './Store';

const PAGES = [['/', 'Home'], ['/review', 'Review'], ['/audit', 'Audit'], ['/history', 'History']];

export default function Shell({ children }: { children: ReactNode }) {
  const path = usePathname().replace(/\/$/, '') || '/';
  const { message, freed, run, hush, reset } = useStore();
  // What was said on one page makes no sense on the next.
  useEffect(hush, [path, hush]);
  return (
    <div className="app" data-home={path === '/' || undefined}>
      <a className="skip" href="#main">Skip to the page</a>
      <header>
        <p><b>Safe Record Matching</b> <span>by Suit Yourself Solutions</span></p>
        <nav aria-label="Pages">{PAGES.map(([to, text]) => <Link key={to} href={to} aria-current={path === to ? 'page' : undefined}>{text}</Link>)}</nav>
      </header>
      <main id="main" tabIndex={-1}>{children}</main>
      <footer>
        <p><b>Demo data.</b> Every business is made up, and changes stay in your browser.</p>
        <div className="said" data-on={message ? '' : undefined}><p role="status">{message}</p>{freed ? <button type="button" className="link" onClick={run}>Run matching again</button> : null}</div>
        <button type="button" className="link" onClick={reset}>Reset demo</button>
      </footer>
    </div>
  );
}
