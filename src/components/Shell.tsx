'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { useStore } from './Store';
import Tour, { startTour, type Stop } from './Tour';

const HELLO = { title: 'Is this the same customer?', text: 'Five systems, five different IDs, one customer. This works out who’s who without guessing. Want a quick look around?' };
const STEPS: Stop[] = [
  { path: '/', at: '.stats', title: 'Where things stand', text: 'Most links are sure. Two look wrong, and some need a person.' },
  { path: '/customers', at: '.cross [data-k=wrong], .cross', title: 'One customer, five IDs', text: 'A check means it’s proved. Red means the link looks wrong.' },
  { path: '/review', at: '.compare tfoot .btn, .compare', title: 'You decide', text: 'When it can’t prove a match, it shows you both and waits.' },
  { path: '/break', at: '.ask-it', title: 'Now try to break it', text: 'Press the button and see if it gets fooled.' },
];

const PAGES = [['/', 'Home'], ['/customers', 'Customers'], ['/review', 'Review'], ['/break', 'Break it'], ['/history', 'History']];

export default function Shell({ children }: { children: ReactNode }) {
  const path = usePathname().replace(/\/$/, '') || '/';
  const { message, hush, reset } = useStore();
  // What was said on one page makes no sense on the next.
  useEffect(hush, [path, hush]);
  return (
    <div className="app" data-home={path === '/' || undefined}>
      <a className="skip" href="#main">Skip to the page</a>
      <header>
        <p><svg className="logo" aria-hidden="true" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#1f3bd1"/><path d="M9 9c0 18 14 20 14 14" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round"/><circle cx="9" cy="9" r="4" fill="#fff"/><circle cx="23" cy="22" r="4" fill="#fff"/></svg><b>One Customer, Five Systems</b> <a className="home-link" href="https://github.com/gbpolson"><span aria-hidden="true">← </span>Back to GitHub</a></p>
        <nav aria-label="Pages">{PAGES.map(([to, text]) => <Link key={to} href={to} aria-current={path === to ? 'page' : undefined}>{text}</Link>)}</nav>
      </header>
      <main id="main" tabIndex={-1}>{children}</main>
      <footer>
        <p><b>Portfolio demo.</b> Not a production system. Everything in it is made up.</p>
        <div className="said" data-on={message ? '' : undefined}><p role="status">{message}</p></div>
        <button type="button" className="link" onClick={startTour}>Take the tour</button>
        <button type="button" className="link" onClick={reset}>Reset demo</button>
      </footer>
      <Tour name="safe-record-matching" hello={HELLO} steps={STEPS} />
    </div>
  );
}
