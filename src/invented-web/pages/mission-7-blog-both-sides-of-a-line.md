---
format: 1
address: rowsandregrets.example/both-sides-of-a-line
kind: blog
title: Both sides of a line
author: Ingrid Vance
date: 2015-10-26
tags: [testing, detective work]
usefulness: helpful
foundBy:
  - how to test a limit
  - test for a boundary
  - off by one test
  - what to test when a limit changes
leadsTo:
  - mission: mission-7
    answer: fix
    edit: use the limit from your own ticket
comments:
  - author: Tomasz
    text: I have a test with 12 and one with 40. I thought that was thorough.
  - author: Ingrid Vance
    text: It is. It thoroughly tests 12 and 40.
  - author: Priya N.
    text: What did the boy do?
  - author: Ingrid Vance
    text: He had the ice cream. He was ten.
---
At our clinic, children under ten are free. On Tuesday, a boy turned ten, and nobody could tell me if he was free. The sign said "under ten". The program said nothing, because it sent him a bill of 0 dollars and then another one of 35.

There was a test. It took a child of four, and a man of fifty. Both were right. They're both right in *every* program that has a line anywhere between four and fifty.

A limit is a line, and a mistake in a line is nearly always one step long. Somebody wrote "from" and meant "above". So a test that stands far away from the line sees nothing. You need two of them, and they have to stand as close as they can:

- the **last** number on this side
- the **first** number on the other side

For us that's nine and ten. If your numbers have a fraction, then the last one on this side has one too. The last price below 20 dollars isn't 19. It's 19.99.

Then I do one more thing, and it takes a minute. I move the line in the code by one step and run the tests. If they are all green, I haven't tested the line. I've tested the neighborhood. I move it the other way, and do it again. Then I put it back. This is the part that people forget, so I have it on a note.

It's also a good way to read other people's tests. Move something, and see who shouts.
