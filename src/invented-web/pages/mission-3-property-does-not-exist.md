---
format: 1
address: heapunderflow.example/questions/59377
kind: question
title: "TypeScript says that a property does not exist on type, but I can see it in the data (TS2339)"
author: exhibit_a
date: 2015-06-11
votes: 33
tags: [typescript, react, interface]
usefulness: helpful
foundBy:
  - TS2339
  - "error TS2339: Property 'lastContacted' does not exist on type 'Customer'."
  - typescript add property to interface
---
I print the data from our server and there it is, `nickname`, with a value and everything. TypeScript insists:

```text
error TS2339: Property 'nickname' does not exist on type 'Pet'.
```

One of us is looking at a different dog. How do I convince the compiler?

--- answer
author: typesetter
date: 2015-06-11
votes: 47
accepted: true
leadsTo:
  - mission: mission-3
    answer: fix
    edit: change the interface and the property to your own
comments:
  - author: exhibit_a
    text: So the compiler never looks at the data?
  - author: typesetter
    text: Never. It has gone home by the time the data arrives.
  - author: hollis_k
    text: It works the other way round too. If you add the line but the server does not send the field, the compiler is happy and the cell is empty.
---
TypeScript does not look at the data. It looks at the description of the data that somebody wrote, somewhere near the top of the file or in a file next to it. Find it and add a line:

```ts
interface Pet {
  id: number;
  name: string;
  nickname: string;
}
```

If some pets have no nickname, do not promise one. Write what may really arrive, and the compiler will remind you of the others:

```ts
nickname: string | null;
```
