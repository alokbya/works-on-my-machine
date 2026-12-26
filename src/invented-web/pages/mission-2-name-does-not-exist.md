---
format: 1
address: heapunderflow.example/questions/8831
kind: question
title: "CS0103: The name does not exist in the current context, but I copied it exactly"
author: paste_and_pray
date: 2010-01-28
votes: 74
tags: [c#, compiler-errors]
usefulness: helpful
foundBy:
  - CS0103
  - "src/CustomerLookup.Core/Statements/Statement.cs(19,27): error CS0103: The name 'orders' does not exist in the current context"
  - the name does not exist in the current context
comments:
  - author: old_mainframe
    text: What did you copy it from?
  - author: paste_and_pray
    text: From here.
---
I found an answer on this site with 40 votes. I copied it letter by letter. The compiler says:

```text
error CS0103: The name 'rentals' does not exist in the current context
```

It exists on the page I copied it from. I can see it. Forty people could see it.

--- answer
author: hollis_k
date: 2010-01-28
votes: 102
accepted: true
comments:
  - author: paste_and_pray
    text: So "context" means "my file".
  - author: hollis_k
    text: In your case, yes.
---
It exists in *their* program. The compiler only knows yours. Whoever wrote that answer has a list called `rentals`, and you have a list called something else.

Go through the pasted line and replace every name that belongs to them:

```csharp
// theirs
var late = rentals.Where(r => r.DueOn < today);

// yours, if your list is called loans and its date is called ReturnBy
var late = loans.Where(r => r.ReturnBy < today);
```

The `r` can stay. It is introduced right there, in front of the arrow, so it travels with the line.

If the name *is* yours, check two more things. C# cares about capital letters, so `Total` and `total` are strangers to each other. And a variable that is born between `{` and `}` is gone after the `}`.

--- answer
author: mr_semicolon
date: 2010-02-02
votes: 8
---
The compiler has told you the file, the line, the column and the word. I do not know what else it could do for you. Drive over?
