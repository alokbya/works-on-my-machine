---
format: 1
address: csharp-handbook.example/nullable-values
kind: documentation
title: "Values that may be missing: DateTime?, int? and other question marks"
author: Handbook editors
date: 2015-09-02
usefulness: helpful
foundBy:
  - c# question mark after type
  - c# ?? operator
  - c# DateTime? HasValue
  - "error CS1501: No overload for method 'ToString' takes 1 arguments"
leadsTo:
  - mission: mission-1
    answer: fix
    edit: use the names from your own code, your own date format and the text you need
---
A `DateTime` always holds a date. There is no empty one. If a date may be missing, such as the day on which a library book came back, put a question mark after the type:

```csharp
DateTime? returnedOn = null;             // the book is still out
returnedOn = new DateTime(2015, 3, 9);   // the book is back
```

This works for every plain value: `int?`, `decimal?`, `bool?`. Text does not need it, because a `string` can always be `null`.

## Looking inside

```table
You write | You get
`returnedOn.HasValue` | `true` if there is a date
`returnedOn == null` | `true` if there is none
`returnedOn.Value` | The date. If there is none, the program stops with `InvalidOperationException: Nullable object must have a value.`
`returnedOn.GetValueOrDefault()` | The date. If there is none, January 1 of the year 1, which is hardly ever something to show to a person
```

## Showing the value, or something else

The long way works in every version of C#:

```csharp
string text;
if (returnedOn.HasValue)
{
    text = returnedOn.Value.ToString("MMMM d");
}
else
{
    text = "Still on loan";
}
```

C# 6 can say the same in one line:

```csharp
string text = returnedOn?.ToString("MMMM d") ?? "Still on loan";
```

Read it from left to right.

1. `returnedOn?.ToString("MMMM d")` turns the date into text. If there is no date, `?.` (the *null-conditional* operator) skips the call, and the result is `null`.
2. `?? "Still on loan"` (the *null-coalescing* operator) steps in when everything to its left is `null`.

The letters in `"MMMM d"` are explained in [Dates as text](csharp-handbook.example/dates-as-text).

## When the compiler objects

- **CS1501, No overload for method 'ToString' takes 1 arguments.** You wrote `returnedOn.ToString("MMMM d")`. A date that may be missing cannot be formatted directly. Use `?.` or `.Value`.
- **CS0019, Operator '??' cannot be applied to operands of type 'DateTime?' and 'string'.** Both sides of `??` must be the same kind of thing. Turn the date into text first.
- **CS0266, Cannot implicitly convert type 'System.DateTime?' to 'System.DateTime'.** You are putting a date that may be missing into a variable that needs one.
