---
format: 1
address: heapunderflow.example/questions/60452
kind: question
title: "Page crashes only for accounts that are still open: the closing date (DateTime?) is null"
author: careful_carla
date: 2015-10-06
votes: 1
tags: [c#, datetime, nullable]
usefulness: duplicate
duplicateOf: heapunderflow.example/questions/1042
foundBy:
  - page crashes only for some accounts
  - page crashes for accounts that are still open
  - closing date is null
comments:
  - author: old_mainframe
    text: Duplicate. This is about null.
  - author: careful_carla
    text: That question is about a different exception and a different type. Could you tell me which of its answers applies here?
  - author: old_mainframe
    text: All of them, if you think about it.
  - author: careful_carla
    text: I have now thought about it.
  - author: hollis_k
    text: Best question I have read this month. I had the answer half typed when the box disappeared.
---
**What I have.** A page that shows when an account was closed. The closing date is a `DateTime?`, because an account that is still open has none. This is the smallest program that shows the problem:

```csharp
DateTime? closedOn = null;   // the account is still open
Console.WriteLine(closedOn.Value.ToString("MMM d, yyyy"));
```

**What happens.** `InvalidOperationException: Nullable object must have a value.`

**What I want.** The closing date if there is one, and the word "Open" if there is none.

**What I have checked.** I opened the page for all 212 accounts. Nine of them crash. In the database, exactly those nine have an empty closing date, and none of the other 203 do.

**What I have read.** [Question 31877](heapunderflow.example/questions/31877), about the same exception. Its accepted answer stops the crash and prints January 1 of the year 1, which is an unusual day to close an account.

**My question.** What is the normal way to write this in C# 6, so that the code says what it means?
