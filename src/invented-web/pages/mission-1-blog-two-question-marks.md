---
format: 1
address: semicolonsandsourdough.example/two-question-marks
kind: blog
title: Two question marks and a loaf
author: Paulette
date: 2015-08-30
usefulness: helpful
foundBy:
  - c# 6 new question mark
  - c# null conditional
  - page crashes when the date is empty
leadsTo:
  - mission: mission-1
    answer: fix
    edit: change the names, the date format and the text
comments:
  - author: Dov
    text: You said weekly. I set an alarm.
  - author: Paulette
    text: I am so sorry, Dov.
  - author: Annika R.
    text: What do you show when there is no loaf at all?
---
I know. It has been eleven months. I said "every Sunday", and then there was the kitchen, and then there was a second kitchen. The starter is alive. Let us not talk about the rest.

I do the web orders for the bakery downstairs, in exchange for bread. On Friday the order page went down, but only for *some* people, which is the worst kind of down. I baked first and looked second, and I recommend this order.

Here is the line that did it:

```csharp
return loaf.BakedOn.Value.ToString("ddd h:mm tt");
```

Everybody whose loaf was out of the oven saw a time. Everybody whose loaf was still a wet lump in a basket saw a crash, because a lump has no `BakedOn`. Not a wrong one. None.

You cannot open an empty date and look inside. My first idea was to make the error go away, and there are many ways to do that. One of them told a customer that her rye was baked in the year 1. She asked for a discount.

My second idea was to ask Marguerite, who runs the shop, what she would *say* to somebody whose bread is not baked yet. She looked at me as if I had asked what flour is. "I say it is still rising."

So that is what the code says now. This is new in C# 6, it is called *null-conditional*, and I have been waiting for it like for a bus:

```csharp
return loaf.BakedOn?.ToString("ddd h:mm tt") ?? "Still rising";
```

One question mark asks "is there a time at all?" and quietly steps back if there is not. Two question marks say what to do then. The words at the end are not a technical detail. They are the feature. The rest is punctuation.

Next Sunday: scoring patterns. I mean it.
