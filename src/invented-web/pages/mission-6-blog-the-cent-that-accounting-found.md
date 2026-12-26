---
format: 1
address: rowsandregrets.example/the-cent-that-accounting-found
kind: blog
title: The cent that accounting found
author: Ingrid Vance
date: 2015-09-21
tags: [money, detective work]
usefulness: helpful
foundBy:
  - total does not match sum of rows
  - total is a few cents off
  - accounting says total is wrong by one cent
leadsTo:
  - mission: mission-6
    answer: nothing-rounded
  - mission: mission-6
    answer: fix
    edit: write it in your own code, and use the rule from the contract
comments:
  - author: Tomasz
    text: What was the rule for the halves?
  - author: Ingrid Vance
    text: It was in a binder. It is always in a binder.
  - author: Priya N.
    text: How many lunches did you owe her in the end?
  - author: Ingrid Vance
    text: That is between me and the lunches.
---
There is a woman in accounting who adds up my reports with a machine that has a paper roll. In eleven years she has been wrong once, and that was the machine. So when she says that my total does not match the sum of its rows, I don't argue. I bring lunch.

Here is what I have learned from her, one lunch at a time.

**A total of rounded amounts isn't the rounded total.** Three people each owe a third of ten dollars. Each of them pays $3.33. The till has $9.99, and that is *correct*, because that's what was paid. If I add up the exact thirds and round at the end, I print $10.00 under three rows of $3.33, and she sends it back. So: round each row the way it is really paid, and then add up the rounded rows. Taking the rounding out makes the code shorter, and the total wrong.

**Find the rows, not the total.** "Four cents short" tells you nothing. Go through the rows and mark each one that is off. Then write down what the row was *before* it was rounded, with all its digits. When I did this, every single one ended in a 5.

**Then ask two questions, in this order.** Is it really a 5, or is it a 4.99999999 that looks like one? That depends on the kind of number, and for money the only good kind is the one that counts like people do. And if it really is a 5: who says where it goes? Not the computer. The computer has an opinion, but nobody asked it.

I had fixed only the second one, and I was one cent better. I nearly threw the change away, because "it didn't work". It did work. There were just two of them.
