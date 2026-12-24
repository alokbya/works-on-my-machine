---
format: 1
address: heapunderflow.example/questions/1042
kind: question
title: What is a NullReferenceException, and why do I have one?
author: first_week
date: 2008-10-02
votes: 4310
tags: [c#, "null", exceptions, start-here]
usefulness: helpful
foundBy:
  - "NullReferenceException: Object reference not set to an instance of an object."
  - what is null
  - object reference not set
comments:
  - author: old_mainframe
    text: Every other question on this site is a duplicate of this one.
  - author: first_week
    text: I got a promotion since I asked this. I still have the exception.
---
My program stops and says

```text
Object reference not set to an instance of an object.
```

I did not set any object references. Was I supposed to?

--- answer
author: the_long_answer
date: 2008-10-02
votes: 5127
accepted: true
comments:
  - author: tab_hoarder
    text: I have had this page open since 2009.
  - author: moderately_ok
    text: 'Seventh edit: fixed a comma.'
---
## What it means

You used a dot on something that is not there. `null` is C#'s word for "no object". You can carry it around, compare it and pass it on, but you cannot ask it for anything:

```csharp
string name = null;
Console.WriteLine(name.Length);   // NullReferenceException
```

## How to find it

The stack trace names a line. On that line, look at every dot. The thing in front of one of those dots is null. There are never many candidates, and it is never the one you are sure about.

## How to fix it

Work out *why* it is null, and then choose one:

- It should never be null. Then the mistake is earlier, where somebody forgot to fill it.
- It may be null, and that means something. Then say so in the code:

```csharp
if (name == null)
{
    name = "(no name given)";
}
```

Do not wrap the line in `try` and `catch`. That is not a fix, it is a blanket.

## What this page is not about

*Added in 2014.* A `DateTime?` or an `int?` complains in different words: "Nullable object must have a value". That is a different exception with a different answer. Please stop closing those questions as duplicates of this one.

--- answer
author: mr_semicolon
date: 2010-11-30
votes: 892
---
Something is null. It is in front of a dot. Look at the line number.

Everything else on this page is decoration.
