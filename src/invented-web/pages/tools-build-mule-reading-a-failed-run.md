---
format: 1
address: buildmule.example/docs/reading-a-failed-run
kind: documentation
title: Reading a failed run
author: The Build Mule team
date: 2015-08-04
usefulness: helpful
foundBy:
  - build mule
  - build mule failed
  - build failed how to read the log
  - build server tests failed
---
Build Mule carries your code from the repository to your test site. It is patient, it is strong, and it stops the moment something looks wrong. This page explains why it has stopped.

## The three steps

Every push starts one run. A run has three steps, and a step only starts when the one before it has passed:

```text
compile  →  run every test  →  deploy to the test site
```

A run that stops at any step deploys **nothing**. Your test site keeps the last version that made it all the way. That is a feature.

A branch other than `master` stops after the second step, also when everything is fine. It is tested and not deployed. Merge it, and `master` gets a run of its own.

## It stopped at "compile"

The log shows a file, a line and an error code:

```text
Invoice.cs(12,34): error CS0103: The name 'orders' does not exist in the current context
```

Start with the *first* error. The others are often only its echo. If the same code compiles on your own computer, then you have probably not committed all of your files.

## It stopped at "run every test"

The log shows the name of the test and what went wrong:

```text
FAIL InvoiceTests.TotalOfAprilMatches
AssertionException: Expected: 310.00  But was: 295.50
```

"Expected" is the number in the test. "But was" is the number that your code came up with. One of the two is wrong. **Build Mule does not know which one.** It runs all tests, including the ones that you did not know about, so run them all on your own computer before you push.

## It passed, but the page is still wrong

Then no test looks at what you are looking at. Reload the page, and check that the run belongs to *your* commit.

## Frequently asked

**Can I make it skip the tests?** No.

**My manager would like to know if I can make it skip the tests.** No.
