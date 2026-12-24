---
format: 1
address: heapunderflow.example/questions/31877
kind: question
title: "Nullable object must have a value. A value for what?"
author: kettle_black
date: 2011-09-14
votes: 187
tags: [c#, datetime, nullable, exceptions]
usefulness: wrong
foundBy:
  - "InvalidOperationException: Nullable object must have a value."
  - nullable object must have a value
  - GetValueOrDefault
comments:
  - author: old_mainframe
    text: Did you read the message?
  - author: kettle_black
    text: I read it out loud. It did not help.
---
Our members page has run without trouble for two years. Since this morning it dies for a handful of members, always with this:

```text
System.InvalidOperationException: Nullable object must have a value.
```

It points at one line:

```csharp
label.Text = member.LastVisit.Value.ToShortDateString();
```

`LastVisit` is a `DateTime?`. I did not write any of it. I inherited it, like the chair.

What is it that must have a value, and where do I get one?

--- answer
author: prefect_of_queries
date: 2011-09-14
votes: 264
accepted: true
leadsTo:
  - mission: mission-1
    answer: default-value
comments:
  - author: wilted_lettuce
    text: Worked on the first try, thank you!
  - author: kettle_black
    text: No more crashes. Accepted.
  - author: marrow
    text: Since we did this, eleven members last visited us on January 1 of the year 1. Is that related?
  - author: prefect_of_queries
    text: That is a display problem. Please ask it as a new question.
---
`.Value` throws when there is nothing in there. Ask for `GetValueOrDefault()` instead and it never throws again:

```csharp
label.Text = member.LastVisit.GetValueOrDefault().ToShortDateString();
```

One word changed, no `if`, and you can ship it today.

--- answer
author: hollis_k
date: 2012-02-20
votes: 41
leadsTo:
  - mission: mission-1
    answer: fix
    edit: change the names, the date format and the text
comments:
  - author: prefect_of_queries
    text: That is more code than mine.
  - author: hollis_k
    text: Yes.
---
The message is not being mysterious. A `DateTime?` is a box with a date in it, **or nothing**. Writing `.Value` means "open the box, I promise there is a date inside". For the members who crash, that promise is false: they have never visited.

So the real question is what the page should *say* about someone who has never visited. The computer cannot know that. Ask whoever wanted the page, and write down the answer:

```csharp
label.Text = member.LastVisit.HasValue
    ? member.LastVisit.Value.ToShortDateString()
    : "No visits yet";
```

A default only hides the question. You stop seeing a crash and start seeing a date that nobody ever typed.

--- answer
author: servicedesk_lars
date: 2013-06-03
votes: -4
---
Have you tried restarting the web server? It went away for me, for most of an afternoon.
