---
format: 1
address: cs.ostler.example/~rquill/cs214/lecture-9
kind: documentation
title: "Lecture 9: Values that may be missing"
author: R. Quill
date: 2015-10-27
usefulness: helpful
foundBy:
  - typescript string or null
  - typescript possibly null
  - TS18047
  - "error TS2345: Argument of type 'string | null' is not assignable to parameter of type 'string'."
leadsTo:
  - mission: mission-3
    answer: fix
    edit: use the names from your own code and your own text
---
*Last week eleven of you handed in a program that greets people as "null". This lecture is dedicated to them.*

## 1. Saying it

In TypeScript, a type is a list of what may turn up. The bar means "or":

```ts
interface Patient {
  name: string;
  nextVisit: string | null;   // null: nothing is planned
}
```

A field with a question mark, `nextVisit?: string`, may be left out completely. Its value is then `undefined`. Data from a server usually has `null`, so look at the data before you choose.

## 2. Being held to it

After that, the compiler refuses every use that forgets the second case:

```ts
patient.nextVisit.slice(0, 10)   // TS18047: 'patient.nextVisit' is possibly 'null'.
```

This is not an obstacle. This is the only friend you have at 11 pm.

## 3. Dealing with it

```ts
function describe(patient: Patient): string {
  if (patient.nextVisit === null) {
    return "Nothing planned";
  }
  return patient.nextVisit.slice(0, 10);   // from here on, it can only be text
}
```

If you only want to show the value or a word in its place, `||` is enough. It takes the right side when the left side is empty:

```ts
patient.nextVisit || "Nothing planned"
```

## 4. Messages that you will meet in homework 4

```table
Code | What it says | What it means
TS18047 | … is possibly 'null' | You used a dot on something that may be missing
TS18048 | … is possibly 'undefined' | The same, for a field with a question mark
TS2345 | Argument of type 'string \| null' is not assignable to parameter of type 'string' | The function was not told about the missing case. Change its parameter, or check before you call it
TS2322 | Type 'null' is not assignable to type 'string' | You promised text and delivered nothing
TS7006, TS7031 | … implicitly has an 'any' type | You did not say what goes in. Write its type
TS2304, TS2552 | Cannot find name '…' | A typing mistake, or a name from somebody else's homework
```

## 5. What I will not accept

Writing `any`, or an exclamation mark behind the value (`patient.nextVisit!`), to make the message go away. The program then crashes with "Cannot read properties of null" in front of somebody who did not take this course.

*Homework 4 is due on Friday at noon. Noon is at 12:00.*
