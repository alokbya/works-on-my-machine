---
format: 1
address: gordscodeattic.example/2007/02/empty-dates
kind: blog
title: A neat trick for empty dates
author: Gord
date: 2007-02-11
usefulness: outdated
foundBy:
  - DateTime.MinValue empty date
  - c# empty date trick
  - "error CS1056: Unexpected character"
comments:
  - author: Priti
    text: Copied this into my project and got "Unexpected character '“'" (CS1056) four times. I think your blog changes the quotes.
  - author: Gord
    text: The theme does that. I like how they look.
  - author: a former user of this trick
    text: 'Greetings from 2012. We now have 4,000 members who left the club in the year 1.'
---
Evening all. Finally got the new theme working (thoughts on the green??), so here is something useful for a change.

As you know, a `DateTime` can't be empty. The new C# has these "nullable" things with a question mark, but honestly I have been doing this for a long time and I don't see them catching on. You don't need them! Just pick a date that nobody will ever use:

```csharp
public DateTime LeftOn = DateTime.MinValue;   // means "has not left"
```

Then, wherever you show it:

```csharp
if (member.LeftOn == DateTime.MinValue)
    return “”;
return member.LeftOn.ToString(“MMM d, yyyy”);
```

Works a treat. The only thing to remember is that EVERY page, EVERY report and EVERY person who ever works on the program must know about the secret date. In our team that is me, so no problem there.

Next week: part 2 of my series on printing labels. Same warning as last time, it gets technical.

Gord
