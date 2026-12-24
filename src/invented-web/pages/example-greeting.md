---
format: 1
address: heapunderflow.example/questions/20417
kind: question
title: How do I put a comma between two strings?
author: string_theory
date: 2013-04-02
votes: 14
tags: [c#, strings]
usefulness: helpful
foundBy:
  - join strings with a comma
  - "The name 'client' does not exist in the current context"
comments:
  - author: old_mainframe
    text: What have you tried?
---
I have a greeting and a name, and they come out as `Hello Ruth`. My boss wants a comma.

```csharp
return "Hello " + customer.GetString("name");
```

--- answer
author: quarterback_dev
date: 2013-04-02
votes: 31
accepted: true
leadsTo:
  - mission: example
    answer: fix
    edit: change the variable name `client`
---
Put the comma inside the quotes, before the space:

```csharp
return "Hello, " + client.GetString("name");
```

--- answer
author: string_theory
date: 2013-04-03
votes: 0
---
Never mind, fixed it.
