---
format: 1
address: rungs.example/releases
kind: documentation
title: Release notes
author: Odile Marchetti
date: 2015-10-06
usefulness: helpful
foundBy:
  - rungs release notes
  - rungs what changed in version 2
  - UpTo is obsolete A rung now says where it begins
---
## 2.1.0 (October 6, 2015)

- `UpTo` and `Otherwise` are back, so that old code compiles again. They are marked as obsolete, they follow the new rule from 2.0.0, and they go away in version 3.
- New: `Until` ends a ladder. A price list for parcels up to 30 kilos can now say what it thinks of a piano.
- New: `TryFind`, for people who don't like exceptions. `Find` throws an `OffTheLadderException` after the end.

## 2.0.0 (September 28, 2015), withdrawn on September 30

- **A rung now says where it begins, and no longer where it ends.** `From(10, …)` begins at 10. `Above(10, …)` begins right after it.
- **A limit belongs to the rung that begins there.** Since 2011, it belonged to the rung that ends there. About half of my mail was about this. The other half will arrive now.
- `Count` is gone. I looked for somebody who uses it, and found only a test of `Count`.
- Withdrawn, because `UpTo` was gone too, and nobody's code compiled. Some of the letters were quite personal.

## 1.4.2 (March 11, 2013)

- `Find` no longer looks at every rung when it has already found the right one.

## 1.4.0 (February 2, 2012)

- A value can be anything, and not only a number.

## 1.0.0 (May 23, 2011)

- It works for shoes.
