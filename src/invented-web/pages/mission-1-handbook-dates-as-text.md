---
format: 1
address: csharp-handbook.example/dates-as-text
kind: documentation
title: "Dates as text: the letters in ToString"
author: Handbook editors
date: 2015-05-18
usefulness: helpful
foundBy:
  - c# date format
  - c# ToString MMM d yyyy
  - c# format date month name
---
`ToString` turns a date into text. The text between the quotes is the *format*. Each group of letters in it is replaced by a part of the date:

```csharp
var due = new DateTime(2014, 3, 7, 14, 5, 0);
Console.WriteLine(due.ToString("MMM d, yyyy"));   // Mar 7, 2014
```

## The letters

```table
Letters | Meaning | Example
`d` | Day | 7
`dd` | Day, always two digits | 07
`ddd`, `dddd` | Name of the day | Fri, Friday
`M`, `MM` | Month as a number | 3, 03
`MMM`, `MMMM` | Name of the month | Mar, March
`yyyy` | Year | 2014
`h`, `hh` | Hour on a clock with twelve hours | 2, 02
`H`, `HH` | Hour on a clock with twenty-four hours | 14, 14
`m`, `mm` | Minutes | 5, 05
`tt` | Morning or afternoon | PM
```

Everything else, such as commas, spaces and dashes, is copied as it is. One letter *alone* is an exception: `"d"` stands for a complete short date, 3/7/2014.

## Large M, small m

Large `M` is the month. Small `m` is the minutes. The compiler cannot tell you when you mix them up, because both are allowed:

```csharp
Console.WriteLine(due.ToString("yyyy-mm-dd"));   // 2014-05-07, and it is not May
```

## A date that may be missing

A format only works on a `DateTime`. On a `DateTime?` you get compiler error CS1501. See [Values that may be missing](csharp-handbook.example/nullable-values).
