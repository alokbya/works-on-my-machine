---
format: 1
address: heapunderflow.example/questions/39984
kind: question
title: I fixed a bug and now an old test fails. Which one do I change?
author: green_bar_gary
date: 2013-07-22
votes: 96
tags: [c#, testing, etiquette]
usefulness: helpful
foundBy:
  - "Expected: 1114.50  But was: 1052.26"
  - test expected but was
  - old test fails after bug fix
  - is the test wrong
leadsTo:
  - mission: mission-2
    answer: fix
    edit: change the expected total in the old test to the total in the ticket
comments:
  - author: old_mainframe
    text: What does "fixed" mean here?
  - author: green_bar_gary
    text: I had this conversation at work already.
---
Our invoices counted the deposit twice. I fixed that. Now the build is red, because of a test that has been green for two years:

```text
Expected: 310.00  But was: 295.50
```

I was taught that you never touch a test to make it pass. But if I listen to the test, I have to put the bug back. Do I change the test or do I change the code?

--- answer
author: nightshift_nora
date: 2013-07-22
votes: 121
accepted: true
comments:
  - author: green_bar_gary
    text: The test was written by copying the number off the screen. The commit message says "add test". That was the whole investigation.
  - author: nightshift_nora
    text: It usually is.
---
"Expected" is not the truth. It is a number that somebody typed, once. Quite often they ran the code, looked at the result and wrote it down, bug included.

So ask someone who is *not* the code. What does the customer say? The ticket? A person with a calculator?

- **They say 295.50.** Then the test is wrong. Change it, and say why, because the next person will also have been taught never to touch a test.
- **They say 310.00.** Then your fix is wrong. Good thing there was a test.
- **Nobody knows.** Then you have found a much bigger problem. Do not change anything before lunch.

```csharp
Assert.AreEqual(295.50m, invoice.Total);   // was 310.00m, which counted the deposit twice
```

--- answer
author: ship_it_shelby
date: 2013-07-23
votes: -11
comments:
  - author: nightshift_nora
    text: We have found out who broke our build.
---
Delete the test. Then it passes.
