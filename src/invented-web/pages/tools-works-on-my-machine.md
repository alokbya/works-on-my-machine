---
format: 1
address: heapunderflow.example/questions/44871
kind: question
title: Works on my machine, fails on Build Mule
author: green_bar_gary
date: 2014-06-17
votes: 75
tags: [build-mule, testing, git]
usefulness: helpful
foundBy:
  - works on my machine
  - build passes locally but fails on build mule
  - build mule tests fail
comments:
  - author: old_mainframe
    text: Then we will ship your machine.
  - author: green_bar_gary
    text: That is the fourth time today that somebody said this to me.
---
I press build, I get zero errors. I push, and Build Mule turns red. Same code. What does it have that I do not have?

--- answer
author: nightshift_nora
date: 2014-06-17
votes: 90
accepted: true
comments:
  - author: green_bar_gary
    text: It was number one. I am going to go and sit outside for a bit.
  - author: hollis_k
    text: It is always number one.
---
In the order in which I would bet money on it:

1. **You built it, but you did not run the tests.** "Zero errors" only means that it is C#. It does not mean that it is right. Build Mule runs every test, every time.
2. **You did not commit a file.** Your computer has it, the server does not. Look at the list of changed files.
3. **Somebody else pushed too.** Build Mule tests *their* change together with yours. Pull, and run the tests again.

If a test is red that you have never seen before, read it before you get angry at it. It may be older than your fix. [Then you have another question](heapunderflow.example/questions/39984).

--- answer
author: servicedesk_lars
date: 2014-06-18
votes: -6
---
Restart the build server. If you cannot find it, it is under my desk.
