# Safe Record Matching

**Links the same customer across two systems without guessing.**
By Suit Yourself Solutions (Blake Polson).

### [▶ Open the live demo](https://gbpolson.github.io/safe-record-matching/)

No sign-in. Every business in it is made up, and what you change stays in your own browser.

![The demo's home screen: a telephone switchboard with blue cords for good links and two red cords in the wrong holes, above counts of 140 linked, 2 that look wrong and 40 that need a person](screenshots/home.png)

The switchboard is the data. Every jack is a business and every cord is a link. Undo a bad link and its red cord is gone.

## The problem

Two systems hold the same customers. Somebody links them by name, and most of the links are right. But The Oak Room gets linked to Oak Room Supply, a different business in a different city. Nothing breaks. The reports just quietly become wrong.

## The rules

1. An exact ID match links by itself.
2. A name match is only ever a suggestion, even when the names are identical.
3. An account already linked to one customer can't be given to another.
4. A failed lookup is tried again later. It never counts as "no match".
5. Every link records how it was made, who approved it and when, and can be undone.

## Try this

1. Open **Audit**. The Oak Room is linked to Oak Room Supply's account.
2. Press **Undo this link**, then **Run matching again**. Both businesses now have the right account.
3. Open **Review** and find Maple Street Bakery. There are two of them, with the same name.
4. Open **History** to see who did what, and when.

![The audit page explaining why a link looks wrong](screenshots/audit.png)

## Decisions and tradeoffs

- **More work for people, on purpose.** 40 of the 200 customers need a person. Linking by name would clear that list faster, and some of it would be wrong with nobody knowing.
- **No "95% match" on screen.** A score invites people to click yes. The screen shows what is the same and what is different.
- **If two customers list the same ID, neither links.** Taking whichever came first would be a guess.
- **A person's undo sticks.** Matching won't remake a link somebody took apart.

## How I used AI

I chose the problem and the direction. I worked out the spec with Claude, Anthropic's AI model: the five rules, the screens and what "done" means. Claude then wrote the code and tests from it. The rules and their tests came before any screens.

- **What I overruled:** its first redesign borrowed the 3D city from another product of mine. This needed its own idea, and became a switchboard. I also wanted every task to fit on one screen, edge to edge, with no scrolling to finish it.
- **What checking caught:** words breaking in half on phones, a message from one page still showing on the next, and cords hanging over the label they belonged to. The rule tests passed through all of it, so there are browser tests now too.

There is no AI in the matching itself. These are rules, so the same records always give the same answer.

## Accessibility

Built to WCAG 2.2 AA, the standard usually used to judge ADA compliance on the web.

- Everything works with a keyboard, and focus moves to the next record after each decision
- "Same" and "Different" are written out, never shown by color alone
- It works at 400% zoom, in light and dark, and holds still for anyone who asks for less motion
- The switchboard is decoration. Every number in it is on the page as text

[Automated tests](tests/browser/accessibility.spec.ts) check every page on each change. They can't catch everything, and it hasn't been tried yet by people who use screen readers every day.

## Limits, and what I'd do next

- System B is simulated, including the lookups that fail. A real one needs a connector and a schedule.
- There is no sign-in, so everything is signed "You (demo)". A real one would use the person's login, and keep the history on a server where nobody can edit it.
- Names are compared by the words they share, so a typo like "Mapel" won't be suggested unless the phone number matches.

## Run it

```bash
npm install
```
```bash
npm test
```
```bash
npm run dev
```

For the browser tests, run `npx playwright install chromium` once, then `npm run build` and `npm run test:browser`.

The rules are in [`src/lib/matching.ts`](src/lib/matching.ts) and their tests in [`tests/matching.test.ts`](tests/matching.test.ts). Built with Next.js, TypeScript and three.js.

---

© 2027 Blake Polson. The code is here to read. Please ask before reusing it.
