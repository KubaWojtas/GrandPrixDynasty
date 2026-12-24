# GPD-43: Continue button, spread mail and a News page

Status: approved 2026-12-24. Includes GPD-18 (media and news panel).

## Why

"Go to race week" skips up to two weeks in one click, and the player then faces a pile of mail. A test with three simulated seasons (Williams, no offers or deals made) showed that the skipped days are not the main cause: 7 mails a season arrive on those days, and 51 to 65 arrive around race weekends, mostly at once.

So three things change together: time moves in steps that matter, mail arrives spread over the days, and news leaves the inbox.

## Goals

- One button, and the Space key, move time to the next thing that needs the player.
- Mail reads like a working week, not a pile after each race.
- The inbox holds what concerns the player's own team. Paddock and transfer news has its own page.

## Not in this ticket

- New kinds of mail or news, and rewriting existing texts.
- Changing how decisions work or what they cost.

## What would make this a failure

- A decision lapses because its mail came late.
- Space starts a session or a race by accident.
- Race results or driver moves change because mail is shown later.

## Part 1: News page (GPD-18)

- The inbox gets two views: **Inbox** and **News**.
- News shows, newest first: paddock mail without a decision (now the paddock digest), confirmed moves and rumours about other teams, and the weekly paddock news from the calendar.
- News never counts as unread mail, never stops time and has no badge number. A small dot on the News tab shows there is something new.
- Anything about the player's own drivers, staff or money stays in the inbox, also when the press office sends it. Anything with a decision always stays in the inbox.
- Paddock news and digests in an existing save move to News. Nothing is deleted.
- "Market news" on the market page and the news on Home stay as they are.

## Part 2: Mail spread over the days

- When a race ends, its mail is made at once, as now, but each mail gets an arrival day.
- **Race day:** the race report and medical news.
- **The days after:** everything else, decisions first, at most 2 a day. If the gap is too short for that, the rest is shared evenly over the days there are.
- **Race week:** the required briefings, as now.
- All mail from one race arrives before the next race week begins.
- Until it arrives, a mail is not shown anywhere: not in the inbox, the counts, Home, search or the next-step button. Its date is the day it arrives.
- The game still knows about waiting mail, so it never makes the same mail twice.
- Answer deadlines count in races and stay the same.
- After the last race the mail is spread over the first days of the off-season.
- Mail in an existing save counts as arrived.
- Mail caused by the player's own action, such as a reply to a talk, arrives at once.

## Part 3: The Continue button

- The dock button "Go to race week" becomes **Continue**, with the hint "Bahrain GP in 12 days". "Continue off-season" becomes the same button, with the days to the new season.
- It moves day by day and stops on the first day that brings one of these:
  1. a new mail that needs a decision;
  2. a department dispute;
  3. an answer from an agent, or a transfer choice;
  4. race week, or the new season.
- After stopping for a mail it opens that mail. For a dispute it opens the dispute. Otherwise it opens the calendar, as now.
- If several mails arrive on that day, it opens the first one that needs a decision.
- It stops once for each mail. A decision may be left open, and Continue then goes on.
- Mail without a decision and news do not stop it.
- More urgent next steps, such as a driver without a contract, still take the button's place.

### Space

- Space does the same as clicking Continue, and only while the dock button shows Continue.
- It does nothing while the player types, while a window, menu or search is open, or while another button or link has focus.
- Holding Space counts as one press.
- Space never starts practice, qualifying or a race. That also holds when the dock button still has focus from the last click. Enter works on every button as usual.
- The button shows a small "Space" key hint on screens with a keyboard.

### Home

- "+1 day" and "+1 week" are removed.
- "Go to race week" and "Go to the new season" stay as the deliberate skip. They stop only for a dispute or an agent's answer, as now.

## Part 4: Say no to an offer

- A mail with a sponsor proposal or renewal has a Decline button next to the action. So do the other offers with one button: academy scouting, signing and development camps, driver scouting, paddock events and a response to a rival's car.
- Declining a proposal removes the offer. Declining a renewal leaves the current deal to run out.
- There is no penalty, and the same proposal is not sent again. After a no to a development camp, none is offered for the rest of the season.
- Requests from drivers and staff keep their own answers.

## Part 5: Found while playing three seasons

- The mail of a new season (17 to 21 on one day) is spread in the same way as mail after a race.
- Answering a mail no longer sends a second mail that repeats the answer. The answered mail shows the result.
- News about the player's own organisation is not paddock news.

## Approaches

1. **Always one day.** Simple, but about 14 clicks between two races, and most days are empty.
2. **Continue until something needs you, with spread mail.** Chosen. Few clicks, and each stop has a reason. It needs a rule for what stops time.
3. **At most one week.** Fewer clicks, but the mail still piles up.

For holding mail back, two ways were considered:

- **An arrival day on the mail itself.** Chosen. The mail stays in the one list, so the checks against sending it twice keep working, and it is saved like any other mail.
- **A separate waiting list.** Every check for an existing mail would have to look in two places.

## Left to the builder

- The look of the News view and the key hint, from the pit wall style in Penpot and the shared `ui-` classes.
- Where the shared "has this mail arrived" rule lives. It is pure logic, so `src/app/domain/career-inbox.ts` fits.

## How we know it works

- A simulated season: no more than 2 non-race-day mails a day unless the gap is too short, everything arrived before the next race week, and no mail twice.
- Race results for a fixed seed are the same as before.
- Continue stops on the right day for each of the four reasons, opens the right place, and does not stop twice for one mail.
- Space: works on Home, and does nothing while typing, with a window open, when held down, or when the next step is a session or race.
- An old save opens with all its mail visible, and its paddock news under News.
- Checked in the browser at 1440 and 390 pixels wide.

## Build order

News page, then spread mail, then Continue and Space. Each is its own commit on `features/GPD-43`.
