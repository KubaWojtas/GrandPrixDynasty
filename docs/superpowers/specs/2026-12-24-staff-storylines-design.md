# Four staff storylines (GPD-49)

## Why

You have three senior people: the technical director, the race engineer and the sporting director. Each has a young assistant who learns the job. They get offers, disagree and grow, but you only see that as numbers and short notices on the Staff page. They should write to you as people, want something, and remember what you did.

## Goals

- Four stories that start from what the game already keeps: trust, confidence, friction, loyalty, cooperation between two people, and the rating of the assistants.
- Every answer has a price. Keeping everybody happy at no cost is not possible.
- What you decide is still there next season: a promise, a new person in the job, or somebody who left.

**Not in this ticket:** the commercial staff, scouts and academy staff, new roles, and changes to how staff ratings help the team.

**What would make it a failure:** the same offer both in a mail and on the Staff page, somebody who leaves without a warning, or a story by somebody who no longer works for you.

## The rules stay

At most two stories at once, three races between starts, two races to answer, three seasons of rest for a story. One person tells the same story only once, as with drivers. Staff are described in neutral words.

## What exists already, and how the stories use it

- **Offers from rivals** come with a notice, and you answer on the Staff page. When the story can start, it replaces that notice and the block on the Staff page. In other cases the offer works as it does now, so there is never a double.
- **Department disputes** about the direction of the car stay. The story is about two people, not about the car, and does not start while a dispute is open.
- **Assistants and their promotion** stay. The story uses the same promotion, with the same costs.
- **The yearly review** stays, including the small chance that an unhappy person resigns.

## The stories

**1. Somebody gets an offer.** Told by the person who gets it.
- *Starts when* the game creates an offer, as it does today: for a top rating, or when trust is low.
- *The reason* is money, trust, or a bigger job, and you can read it in the mail.
- *You can* match the salary, ask what is really wrong, or let the person go.
- *Asking* gives a second mail with the real wish: more say in the plans, a training budget, or only the money. You can promise it, pay, or refuse.
- *Endings:* stays, stays with a promise, or leaves for the rival. Then the job is vacant and the assistant can be promoted. A broken promise costs trust, and the next offer is harder to beat.

**2. Two department heads clash.** Told by one of the two.
- *Starts when* two of the three work together badly.
- *You can* support the writer, support the other, put both around one table, or let them solve it.
- *Endings:* peace, with better cooperation; one of them feels betrayed and loses trust; or it stays cold and cooperation drops. A talk works better when both trust you.

**3. A young talent asks for a chance.** Told by the assistant.
- *Starts when* an assistant is close to the level of the boss, or has had no training for two seasons.
- *You can* promote now, give a trial of five races, promise training, or ask for patience.
- *The trial:* the assistant does the job for five races with their own rating, while the boss steps back. After it you get a report and choose who keeps the job. The boss does not like it.
- *Endings:* promoted, back to learning with more experience, or gone to another team when you give nothing at all.

**4. Burnout.** Told by the person, or by a colleague when trust is low.
- *Starts when* the last season was hard: far below the objective, or many friction moments, and the person has worked on without a break.
- *You can* give six races of rest while the assistant takes over, pay for extra help, or ask to keep going.
- *Endings:* back and stronger, with trust; slowly better with the extra help; or a collapse, with a lower rating for the rest of the season.

## New in the game

- **A stand-in in a job for some races.** The assistant's rating counts during a trial or a rest. The Staff page shows who does the job, why and for how long. The person who steps back stays under contract and is paid.
- **A temporary change of a rating,** with the reason on the Staff page.
- **Promises to staff,** kept with the promises to drivers: a training or a say in the plans, due within eight races. The Staff page shows them.

## Approaches

1. **Turn the existing notices into mails.** Little work, but the same two events and no memory.
2. **Stories on the shared engine that use the existing offers, assistants and relations, plus a stand-in.** Chosen.
3. **Staff with their own careers, wishes and page, like drivers.** Much richer, but a system of its own.

## Checking

- Tests for each story: right start, every ending and its effect, somebody who leaves or is replaced in the middle, a stand-in over the winter and after a reload, promises kept and broken.
- Never two versions of one offer.
- Ten seasons with five teams: no rule broken, no text repeated while another is unused, and every story seen across the runs.
- The same careers with and without the staff stories: the car's rating lead may not move by more than about 0.3 points. Staff also change lap time and costs directly, so the average staff rating may not drop by more than about 2 points.
- A browser check of the mails and the Staff page at 1440 and 390 px, and one independent review at the end.

## Left to the builder

Exact amounts, chances and starting limits, tuned with the checks above and named in the final report; the wording, three versions of each text; the split into commits.

## Changed while building

- **An offer can also start by itself,** for somebody who has worked here for two years or more. The game's own offers need a rating of 91 or low trust. Staff start between about 65 and 80 and trust mostly rises, so the story would almost never have been seen.
- **A hard season** is one below the objective, or one in which the team fell three places or more. The objective is nearly always the top ten, so "far below" never happened.
- **Burnout has a fourth ending:** somebody who is asked to keep going may also get through it, and trusts you less.
- **Amounts:** an offer is 15 percent above the salary (8 percent when the game makes it because of poor relations). Matching it costs a bonus of 10 percent of that, doubled after one broken promise. Extra help costs €1.5m. A rest gives 2 rating points until the winter, a collapse takes 6.
- **After the review:** a story ends at once when somebody in it is replaced, a new contract settles an offer, and money that you paid for nothing comes back. There is no story about a job for which a replacement has signed, and no offer while you owe that person a promise. A promise that cannot be kept is not offered. The yearly staff review waits while somebody else does the job.
- **Balance:** twenty careers of five seasons with the team's own money, each with and without the staff stories. When the test player replaced a leaver by the cheapest candidate, the car was 0.22 weaker (uncertainty 0.19) and the average staff rating stayed the same. When the best candidate was hired every time, the staff rating rose by 1.6 and the car was 0.43 weaker (uncertainty 0.16), above the limit of 0.3, because about €1.1m a season went to salaries instead of the car. The amounts were left as they are, because that is the player's choice. The points showed no clear difference in either case. Nobody was dismissed.
