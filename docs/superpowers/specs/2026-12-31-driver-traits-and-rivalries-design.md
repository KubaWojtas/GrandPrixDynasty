# Driver traits (GPD-115) and rivalries you notice (GPD-116)

Approved on 2026-12-31. The goal: you see in a race who a driver is and what he has learned, and a rivalry has consequences you can feel.

## Driver traits (GPD-115)

- **The type stays.** It is who a driver is: it shifts his skills and never changes. Traits come on top: what he has learned.
- **Six traits.** Each works only in its own moment, for your drivers and the rivals alike:

| Trait | When | Effect |
| --- | --- | --- |
| First-lap hero | the start and a restart | +10 starts |
| Reads the rain | a wet track | +5 wet weather |
| Tyre saver | every stint, more as the tyres get older | +5 tyre management |
| Hard to pass | a car attacks him | +8 defending |
| Cool head | the last ten laps with a car within 1.5 s, and a title fight | +10 composure |
| Cracks under pressure | the same moments | -10 composure |

- **How many.** A driver has at most three. Known drivers start with traits that fit them, others with none to two that fit their skills. Nobody starts with "cracks under pressure"; that one only comes from what happens in your career.
- **Learning.** After each race the game looks at what the driver did: places won on lap 1, places won in the rain, places won in a long stint, a car kept behind for many laps, and the last ten laps under pressure. This takes about three to five months, faster when his skills suit the trait. The second and third trait take longer. What he does not keep up fades slowly.
- **Losing one.** Cool head and cracks under pressure exclude each other. A driver who learns one while he has the other first loses the one he has. That goes faster than learning, so a bad spell does not stay for years.
- **Where you see it.** The race wire names a trait once a race when it is at work for your cars or against them. The profile shows the traits, and for your own drivers in words what is changing. You get a mail when your own driver learns or loses one.
- **Saves.** Traits are kept with the driver's skills. Older saves get the starting traits.

## Rivalries (GPD-116)

Built after the traits, on its own branch.

- Finishing ahead of a rival lifts morale a little, finishing behind him costs a little.
- The press conference asks about your driver's strongest rivalry. Backing him lifts his morale and raises the tension; calming it does the opposite.
- When your two drivers are tense, a team order costs the one who must give way more morale, and he ignores it more often.
- The page shows the number that really decides whether teammates fight on track (the friction between them).

## Approaches

- **Traits on top of the types** (chosen): skills, balance and saves stay as they are.
- Traits instead of types: one system of labels, but every driver's skills would need balancing again.

## Not included

Traits for personality off the track, traits you can buy or train directly, and traits in draft mode.

## Build steps

1. `domain/driver-traits.ts`: the traits, the starting traits, what a race teaches and how it adds up, with tests.
2. `features/driver-traits.feature.ts`: traits per driver, the save, learning after a race in every league, the mail.
3. The race: the effect in both race calculations and one line in the race wire.
4. The profile card.
5. Measure whole seasons: how fast drivers learn, and that the results of the field stay about the same.
