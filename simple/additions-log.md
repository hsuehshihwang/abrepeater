# Core additions log

Draft only. Not pushed to GitHub.

## Source

The CEFR-J Wordlist Version 1.6, compiled by Yukio Tono, Tokyo University of Foreign Studies (http://www.cefr-j.org/download.html). Machine-readable file used here: CEFR-J Vocabulary Profile 1.5, https://github.com/openlanguageprofiles/olp-en-cefrj

In this file, A1 1164 items, A2 1411, B1 2446, B2 2778. Below B2: 5021 items, 4443 unique lowercase lemmas. Official CEFR-J Wordlist 1.6 counts are almost the same (A1 1166, A2 1411, B1 2445).

Levels are never invented. If a target word is not in the source, `cefr` is `unlisted`.

## Principles for the core

- The core is a **defining vocabulary**, not every A1 word (CEFR-J A1 has about 1066 headwords).
- Only very basic words a child is likely to know: many, all, some, take, give, back, later, big, small, person, place, thing, time, day, and so on.
- Every initial core word is **CEFR-J A1**. Regular forms are allowed in explanations (`takes`, `took`, `bigger`, `children`, `cannot`).
- Keep the list as small as reasonably possible, but complete enough to explain hard B1/B2 words.
- `most` is A1 in CEFR-J, but it is kept **out** of the core on purpose, so learners practise saying it as “many, but not all”.
- Hard target words never go into the core.
- If an explanation truly needs a word that is not in the core, add that word, mark `added: true` in `core.json`, and write the reason here. Prefer rewriting the explanation first, especially if the missing word is not A1.

## Initial core (batch 1): 391 words, now 392 after additions

- **function** (130): a, about, after, again, ago, all, almost, already, also, always, an, and, another, any, anyone, anything, around, as, at, away, back, because, before, between, both, but, by, down, each, early, every, everybody, everyone, everything, for, from, he, hello, her, here, hers, hi, him, his, how, i, if, in, inside, into, it, its, just, late, later, many, me, mine, more, much, my, near, never, no, not, nothing, now, of, off, often, ok, on, once, only, or, other, our, ours, out, outside, over, own, please, she, so, some, someone, something, soon, sorry, than, thank, thanks, that, the, their, them, then, there, these, they, this, those, through, to, today, together, tomorrow, tonight, too, under, up, us, usually, very, we, well, what, when, where, which, who, whose, why, with, yes, yesterday, you, your, yours
- **adjectives** (44): afraid, bad, best, better, big, careful, clean, closed, cold, dark, different, dirty, easy, fast, full, good, happy, hard, heavy, high, hot, hungry, important, left, light, long, new, nice, old, quiet, ready, right, sad, same, short, sick, slow, small, strong, tall, tired, true, wrong, young
- **time_life** (31): afternoon, birthday, day, end, evening, feeling, hour, idea, job, life, line, minute, money, month, morning, name, night, number, party, piece, plan, problem, side, story, thing, time, way, week, weekend, word, year
- **verbs** (81): agree, arrive, ask, become, begin, believe, bring, buy, call, carry, change, choose, close, come, cut, drink, eat, feel, find, finish, forget, get, give, go, grow, happen, hear, help, hide, hold, hope, hurt, keep, know, learn, leave, let, like, listen, live, look, love, make, meet, move, need, open, pay, play, put, read, remember, run, say, see, set, show, sit, sleep, speak, stand, start, stay, stop, take, teach, tell, think, try, turn, use, wait, wake, walk, want, wash, watch, wear, win, work, write
- **things** (27): animal, bag, ball, basketball, book, bus, car, computer, food, front, game, meal, medicine, music, pair, paper, phone, picture, plane, rain, sky, sport, sun, train, trip, water, weather
- **body** (12): arm, body, ear, eye, face, hair, hand, head, heart, leg, mouth, nose
- **people** (23): baby, boy, brother, child, class, doctor, family, father, friend, girl, group, man, mother, parent, people, person, player, sister, student, teacher, team, woman, worker
- **aux** (10): be, can, could, do, have, may, must, should, will, would
- **places** (19): bed, chair, city, door, home, hospital, hotel, house, kitchen, office, place, room, school, street, table, town, tree, window, world
- **numbers** (14): eight, eleven, first, five, four, nine, one, seven, six, ten, three, twelve, twenty, two

## Words considered and not added

| Word | CEFR-J | Why it stayed out |
| --- | --- | --- |
| most | determiner A1 | Learners can say “many, but not all”. |
| last | determiner A2 | Used “the day…; you cannot do it after that day” and the boost “end day” for *deadline*. |
| country | noun A2 | *passport* uses “another place in the world”. |
| even | adverb A2 | *courage* uses “when you are afraid”, not “even if”. |
| without, enough, follow, few, rest, pain, during, basket, road, far, next | A2 or higher | Explanations were rewritten with A1 words (*street* not *road*, *two or three* not *a few*, *get well* not *rest*). |

## Tweaks while checking batch 1

- **agree** (verb, CEFR-J A1) was missing from the first verb draft. It was added to the *initial* core (not as an exception) because *contract* needs it, and it is a normal A1 defining verb.

## Additions while writing batch 1

None. All 30 explanations, boost phrases, and example sentences were written with the initial A1 core only (plus the target word in each example).

## Additions while rewriting batch 1 (short 3-step format)

| Word | CEFR | Why added |
| --- | --- | --- |
| kind | noun A1 (adjective A2 in CEFR-J; we use only the noun) | Needed for the what_is pattern “X is a kind of Y”, e.g. “Courage is a kind of feeling.” |

No other core words were added. `even` (adverb A2) was not added; courage logic uses “when you are afraid”, not “even when”. `question` is not in the core, so curious logic uses “ask and look more”. `last` stayed out; deadline short is “a day, and you must finish”.

## Additions while writing batch 2

None. All 30 new hard words (what_is / short / logic / example) were written with the existing 392-word A1 core. `check_core.py` passed with hard=60.

New themes in batch 2 include money (refund, withdraw, debt, invest, loan) alongside character, work, health, school, time, travel, and social.

## Later batches

Any new core word must be logged here on the same day, with the word it was needed for.
