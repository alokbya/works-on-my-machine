---
format: 1
address: heapunderflow.example/questions/58213
kind: question
title: Show a word instead of a date when the date is null
author: front_desk_fiona
date: 2015-08-19
votes: 22
tags: [c#, c#-6, datetime, "null"]
usefulness: helpful
foundBy:
  - c# show text when date is null
  - account closing date null
  - "ClosedOn.Value.ToString"
---
I look after the membership page of a gym. When somebody has closed their account, the page shows the closing date. Good.

When somebody has *not* closed their account, the page should show a word. What it does is fall over.

```csharp
return account.ClosedOn.Value.ToString("MMM d, yyyy");
```

I can write five lines of `if`, but I have a feeling that there is something shorter these days.

--- answer
author: two_line_tess
date: 2015-08-19
votes: 35
accepted: true
leadsTo:
  - mission: mission-1
    answer: pasted-na
  - mission: mission-1
    answer: fix
    edit: change the text "N/A" to the word that the ticket asks for
comments:
  - author: front_desk_fiona
    text: Pasted it, went home. Thank you.
  - author: brannock
    text: Needs C# 6, so at my company I can start using it in about 2021.
  - author: pedantic_petra
    text: '"N/A" means "not applicable". A closing date applies to every account, it just has not happened yet. Say what you mean.'
  - author: two_line_tess
    text: Then change the word. It is in quotes. That is what the quotes are for.
---
There is, since this summer:

```csharp
return account.ClosedOn?.ToString("MMM d, yyyy") ?? "N/A";
```

`?.` gives up politely when there is no date. `??` is what you get instead.

--- answer
author: brannock
date: 2015-08-20
votes: 6
leadsTo:
  - mission: mission-1
    answer: fix
    edit: change the text "N/A" to the word that the ticket asks for
---
The five lines of `if`, for whoever has to read this after you:

```csharp
if (account.ClosedOn == null)
{
    return "N/A";
}
return account.ClosedOn.Value.ToString("MMM d, yyyy");
```
