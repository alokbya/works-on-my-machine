---
format: 1
address: heapunderflow.example/questions/59902
kind: question
title: "How do I get rid of \"Parameter implicitly has an 'any' type\" (TS7006)?"
author: rowan_t
date: 2015-07-30
votes: 41
tags: [typescript, react, compiler-errors]
usefulness: wrong
foundBy:
  - TS7006
  - "Parameter 'value' implicitly has an 'any' type"
  - typescript implicitly any
---
I copied a function from a blog. It is ordinary JavaScript and it works there. In our project I get

```text
error TS7006: Parameter 'value' implicitly has an 'any' type.
```

for this:

```js
function shortDate(value) {
  return value.slice(0, 10);
}
```

What does it want, and how do I make it stop?

--- answer
author: ship_it_shelby
date: 2015-07-30
votes: 58
accepted: true
leadsTo:
  - mission: mission-3
    answer: crash-never-contacted
comments:
  - author: rowan_t
    text: Gone. Magic. Thank you!
  - author: rowan_t
    text: "Update from production: \"Cannot read properties of null (reading 'slice')\". Four hundred customers, one of them without a date, and nobody can see the page."
  - author: ship_it_shelby
    text: That is a different question.
---
It wants a type. Give it `any`, which means "whatever", and you will never hear about it again:

```ts
function shortDate(value: any) {
  return value.slice(0, 10);
}
```

--- answer
author: typesetter
date: 2015-08-01
votes: 12
leadsTo:
  - mission: mission-3
    answer: fix
    edit: change the names and the text
---
"You will never hear about it again" is exactly the problem. `any` switches the compiler off for that value.

It asked you a fair question: what is `value`? If your answer is "text, and sometimes nothing", then say that. It will now refuse to compile until you have thought about the "nothing":

```ts
function shortDate(value: string | null) {
  return value === null ? "None" : value.slice(0, 10);
}
```

One more word than the other answer, and you get to sleep.
