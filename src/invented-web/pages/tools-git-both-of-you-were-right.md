---
format: 1
address: gitfordeadlines.example/6-both-of-you-were-right
kind: documentation
title: Both of you were right
author: Philippa Osei
date: 2015-03-02
usefulness: helpful
foundBy:
  - merge conflict
  - git conflict keep both changes
  - what does <<<<<<< mean
  - "error CS8300: Merge conflict marker encountered"
  - "TS1185: Merge conflict marker encountered."
leadsTo:
  - mission: mission-3
    answer: fix
    edit: keep the lines of both sides and delete the three lines with markers
---
A conflict is not an error. It is Git saying: "You both changed this spot. I can count lines, but I cannot read minds. You decide."

It happens when you pull, and somebody has pushed a change to the same lines while you were working. Everything that was not touched by both of you has already been merged. Only the disputed lines are left, and Git writes both versions into your file:

```text
        <th>Name</th>
<<<<<<< master
        <th>Phone</th>
=======
        <th>Town</th>
>>>>>>> origin/master
```

From `<<<<<<<` to `=======` is what *you* wrote. From `=======` to `>>>>>>>` is what *they* wrote.

## Three ways out

- Keep yours. Right, if theirs is wrong.
- Keep theirs. Right, if yours is wrong.
- **Keep both.** Right most of the time, and the one that people forget. You wanted a phone number. They wanted a town. Nobody was wrong.

To keep both, delete the three lines with the arrows and the equals signs. Nothing else:

```text
        <th>Name</th>
        <th>Phone</th>
        <th>Town</th>
```

If the same change is in two places, such as a heading and its cell, use the same order in both.

## And then

1. Look through the whole file for more arrows. There is often a second conflict further down.
2. Build. If an arrow is left, C# says CS8300 and TypeScript says TS1185: *Merge conflict marker encountered*.
3. Look at the page. Are both changes there?
4. Commit, and push again.

Then tell the other person. Not to complain. They have probably never seen their work and yours side by side.
