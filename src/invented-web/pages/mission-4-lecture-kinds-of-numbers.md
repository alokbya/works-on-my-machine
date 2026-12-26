---
format: 1
address: cs.ostler.example/~rquill/cs214/lecture-2
kind: documentation
title: "Lecture 2: Numbers, and what they cannot do"
author: R. Quill
date: 2015-09-08
usefulness: helpful
foundBy:
  - difference between int double and decimal
  - truncation or rounding
  - why is 5 / 12 zero
leadsTo:
  - mission: mission-4
    answer: fix
    edit: use the names from your own code
---
*Welcome back. There are fewer of you. That is normal.*

## 1. Three kinds

```table
Kind | Holds | Good for
`int` | Whole numbers | Counting
`double` | Fractions, nearly | Measuring
`decimal` | Fractions with a limited number of digits, exactly | Money
```

You will hear about the word "nearly" in lecture 11. Do not read ahead. It is upsetting.

## 2. The question from last year's exam

> There are 12 students in a course and 5 of them pass. What does this program print?

```csharp
int passed = 5;
int students = 12;
Console.WriteLine(passed / students * 100);
```

Eleven students wrote "41.67". The program prints `0`. In that course, the program was closer to the truth.

## 3. Why

A program does not know what you are going to do next. It sees `passed / students`, two whole numbers, and answers with a whole number: 12 goes into 5 *zero times*. The `* 100` comes too late.

What is cut off is not rounded. `11 / 12` is also `0`.

## 4. What to write

Turn one of them into a `decimal` before you divide:

```csharp
Console.WriteLine(100m * passed / students);
```

This prints far too many digits. Decide at the very end how many you want to show, and never before: `Math.Round(..., 1)`, or a pattern in `ToString`.

*Homework 2 is about fractions. I would like at least half of it.*
