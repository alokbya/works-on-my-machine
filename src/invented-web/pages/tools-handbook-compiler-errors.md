---
format: 1
address: csharp-handbook.example/compiler-errors
kind: documentation
title: "Compiler errors, translated"
author: Handbook editors
date: 2015-10-12
usefulness: helpful
foundBy:
  - CS1002
  - "error CS1002: ; expected"
  - CS0246
  - CS0029
  - CS1525
  - CS0161
  - CS8059
  - "Feature 'pattern matching' is not available in C# 6. Please use language version 7.0 or greater."
  - c# compiler errors
---
The compiler is precise, but it was not hired for its manners. Each message has a file, a line and a column, and then a code. Fix the first one and build again. The rest often disappears.

## Names

- **CS0103, The name '…' does not exist in the current context.** Nothing with that name exists at that place. A typing mistake, or a name from somebody else's code.
- **CS1061, '…' does not contain a definition for '…'.** The thing in front of the dot exists. The thing behind it does not. If the missing name is `Where`, `Select` or `Sum`, then `using System.Linq;` is missing at the top of the file.
- **CS0117, '…' does not contain a definition for '…'.** The same, inside `new Something { … }` or behind the name of a class.
- **CS0246, The type or namespace name '…' could not be found.** Usually a missing `using` line. `DateTime` needs `using System;`.
- **CS0102, The type '…' already contains a definition for '…'.** It is there twice. This happens after pasting, and after merging.

## Kinds of values

- **CS0029, Cannot implicitly convert type '…' to '…'.** You have one kind of value and that place needs another, such as a date where text is expected. It is also what you get for `=` where you meant `==`.
- **CS0266**, the same, but it adds *An explicit conversion exists*. Typical for a `DateTime?` where a `DateTime` is needed. See [Values that may be missing](csharp-handbook.example/nullable-values).
- **CS0037, Cannot convert null to '…' because it is a non-nullable value type.** It has to hold a value. Put a question mark after its type if it does not.
- **CS0019, Operator '…' cannot be applied to operands of type '…' and '…'.** The two sides do not go together.
- **CS1501, No overload for method '…' takes 1 arguments.** The method exists, but not with that many values between the brackets.
- **CS0664, Literal of type double cannot be implicitly converted to type 'decimal'.** Amounts of money need an `m` behind the number: `12.50m`.

## Punctuation

- **CS1002, ; expected.** The semicolon is missing at the *end of the line before*.
- **CS1513, } expected.** One of your `{` never got its partner.
- **CS1003, Syntax error, ',' expected.** Often a missing comma in a list of properties.
- **CS1012, Too many characters in character literal.** Text needs double quotes: `"Open"`, not `'Open'`.
- **CS1525, Invalid expression term '…'.** A value belongs here, and this is not one. Read the next message too. It often knows more.
- **CS1056, Unexpected character '“'.** You copied this from a blog that has pretty quotes. Type them again.
- **CS8300, Merge conflict marker encountered.** That is not C#, it is Git. See [Both of you were right](gitfordeadlines.example/6-both-of-you-were-right).

## The way through a method

- **CS0161, not all code paths return a value.** There is a way through your `if` that never reaches a `return`. What happens when the condition is false?
- **CS0165, Use of unassigned local variable '…'.** The same idea for a variable: there is a way to get here without filling it.

## You are ahead of your time

- **CS8059, Feature '…' is not available in C# 6. Please use language version …** What you wrote may well be C# somewhere, some day. Not here. Write it the long way: `x != null` instead of `x is not null`, and an ordinary `if` instead of a `switch` with arrows.
