---
format: 1
address: gitfordeadlines.example/2-the-daily-round
kind: documentation
title: The daily round
author: Philippa Osei
date: 2015-02-10
usefulness: helpful
foundBy:
  - git commit and push
  - what is a commit
  - git pull
  - git for beginners
  - git create branch
  - git checkout -b
  - what is a pull request
---
This chapter is for beginners, and for everybody who has been a beginner for six years. You do not have to understand Git. You have to understand where your work *is*. There are only three places:

```text
your files  ──commit──►  your own history  ──push──►  the shared history
     ▲                                                       │
     └───────────────────────── pull ────────────────────────┘
```

**Commit** writes down what your files look like now, with a sentence about why. It happens on your computer. Nobody else can see it. People forget this about once a week, for their whole career.

**Push** sends your commits to the server. *Now* the others can see them, and the build server starts to work.

**Pull** brings the commits of the others to you and mixes them into your files. If you both changed the same lines, you get a conflict. That is [chapter 6](gitfordeadlines.example/6-both-of-you-were-right), and it is less bad than it looks.

## A normal day

1. Pull, before you start.
2. Change something small, until it works.
3. Look at your changes. All of them. There is always one line that you do not remember.
4. Commit.
5. Push.

With the keyboard it looks like this. Most editors have a button for each line:

```text
git pull
git status
git add CustomerCard.cs
git commit -m "Show the phone number of new customers"
git push
```

## When nobody may push to master

`master` is the branch that everybody shares. In many teams the server protects it, and only a pull request can change it. Then a day has two more steps, and they are short:

```text
master  ──checkout -b──►  your branch  ──push──►  pull request  ──merge──►  master
```

A branch is only a name for where you are. Make one for each task, before you change anything:

```text
git checkout master
git pull
git checkout -b phone-number
```

Commit as always. The first push has to say where the branch goes. After that, `git push` is enough:

```text
git push -u origin phone-number
```

Then somebody reads the pull request on your team's website. In some teams, the first push opens it by itself. If `master` has moved on in the meantime, bring your branch up to date and push again:

```text
git pull origin master
```

## The sentence

Write *why*, not *what*. "Fix" helps nobody. "Statement left out the last day of the month" helps you, in March, when somebody asks.
