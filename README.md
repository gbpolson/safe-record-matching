# One Customer, Five Systems

[← Back to all projects](https://github.com/gbpolson)

**The same customer has five different IDs. This links them without guessing, and catches it when something goes wrong.**
By Suit Yourself Solutions (Blake Polson).

### [▶ Open the live demo](https://gbpolson.github.io/safe-record-matching/)

No sign-in. A short tour shows you around, and what you change stays in your own browser.

> **About this demo.** I built it from scratch for my portfolio, with made-up data. It isn't a production system. There's no code, data or branding from an employer or client in it, and the systems I build for real companies stay private.

![The home screen: a telephone switchboard with a row for each of five systems, blue cords joining each customer's records, and two red cords in the wrong holes](screenshots/home.png)

The switchboard is the data. Each row is a system, each jack is a record, and each customer is one line of cord running through all five. Undo a bad link and its red cord is gone.

## The problem

Sales, bookings, websites, listings and support each keep their own ID for the same customer. Something has to say which ones belong together. Do it by name, and The Oak Room ends up showing Oak Room Supply's bookings. Nothing crashes. Every report built on that link is just quietly wrong.

This is called **identity resolution**, and the map between the IDs is a **crosswalk**.

## The rules

1. The same shared ID links by itself. Nothing else does.
2. A name is only ever a suggestion for a person, even when it's identical.
3. One record belongs to one customer.
4. An answer is checked before it's believed, whichever system it came from.
5. What a person decided outlives anything a machine sends.
6. No answer isn't the same as no match.

## Try to break it

The **Break it** page sends in five things that really go wrong between systems. Each goes through the same rules as everything else, so nothing about the outcome is scripted.

| What goes wrong | If it were believed | What happens here |
|---|---|---|
| A customer's ID changes | All their links vanish | Links point at each system's own record, so they hold. The old ID is remembered |
| A system confidently sends the wrong account | Three businesses show a stranger's data | Refused, because the account can't be proved to be theirs |
| An old sync writes a fixed mistake back | The fix is lost without a word | Refused, because a person took that link apart |
| A report hasn't caught up | Somebody hunts for a bug that isn't there | It says "Report is behind", not "wrong" |
| A script guesses by name | A plumber is linked to a bookshop | Refused, and offered to a person as a suggestion |

![The Break it page after changing an ID: what would have happened, what did, and all five links still holding](screenshots/break.png)

## Try this

1. Open **Customers**. The Oak Room's booking account looks wrong. Press **Undo**, and both businesses get the right one.
2. Search for `site-8300`. Any ID from any system finds the customer.
3. Open **Review** and choose Maple Street Bakery. Two bakeries share the name.
4. Go through **Break it**, then look for what was caught in **History**.

## Decisions and tradeoffs

- **More work for people, on purpose.** Ten links wait for somebody. Matching by name would clear them in a second, and two of them would be wrong.
- **No "95% match".** A score invites people to click yes. You see what is the same, what is different, and how we know.
- **Links hold on to each system's own ID, not the shared one.** The shared ID is how a link is proved. It changes, so it can't be what the link hangs on.
- **When two records carry the same ID, neither links.** Taking whichever came first would be a guess.

## How I used AI

I chose the problem and the direction. I worked out the spec with Claude, Anthropic's AI model: the rules, the screens and the failures it has to survive. Claude then wrote the code and tests from it. The rules and their tests came before any screens.

- **What I changed:** the first version matched two systems. The real problem is bigger than that, so it became five, with a way to break it and watch.
- **What I overruled:** an early design borrowed the 3D city from another product of mine, and a later one was bright yellow. I also wanted every task to fit on one screen, edge to edge.
- **What checking caught:** a test that quietly skipped the hardest screen, and a headline running into the picture. The rule tests passed through both.

There is no AI in the matching itself. These are rules, so the same records always give the same answer.

## Accessibility

Built to WCAG 2.2 AA, the standard usually used to judge ADA compliance on the web.

- Everything works with a keyboard, and focus moves to the next record after each decision
- "Same", "Different" and "Looks wrong" are written out, never shown by color alone
- It works at 400% zoom, in light and dark, and holds still for anyone who asks for less motion
- The switchboard is decoration. Every number in it is on the page as text

[Automated tests](tests/browser/accessibility.spec.ts) check every page on each change. They can't catch everything, and it hasn't been tried yet by people who use screen readers every day.

## Limits, and what a real one needs

The five systems are stand-ins inside your browser. A real one needs sign-in, a server that enforces these rules, real connections, and a check that nobody else changed a link while you were looking at it.

## Run it

```bash
npm ci
```

```bash
npm run dev
```

`npm test` runs the rule tests. For the browser tests, run `npx playwright install chromium` once, then `npm run build` and `npm run test:browser`.

Built with Next.js, TypeScript and three.js. [The rules are in `src/lib/identity.ts`](src/lib/identity.ts), separate from the screens, and [every rule has a test](tests/identity.test.ts).
