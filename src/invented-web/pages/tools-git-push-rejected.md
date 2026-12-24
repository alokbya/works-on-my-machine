---
format: 1
address: heapunderflow.example/questions/12007
kind: question
title: "Push rejected because it was not a simple fast-forward. Simple compared to what?"
author: late_again
date: 2012-08-15
votes: 211
tags: [git, push]
usefulness: wrong
foundBy:
  - git push rejected
  - "Push rejected because it was not a simple fast-forward"
  - failed to push some refs
  - updates were rejected because the remote contains work
comments:
  - author: clock_watcher
    text: What time is it there?
  - author: late_again
    text: 5:52 pm. I have a train.
---
I have committed my change. I want to push it and go home. Git says no:

```text
Push rejected because it was not a simple fast-forward.
```

My colleague gets a longer one: `failed to push some refs`, and then `Updates were rejected because the remote contains work that you do not have locally`. What do I press?

--- answer
author: ship_it_shelby
date: 2012-08-15
votes: 95
accepted: true
comments:
  - author: late_again
    text: Made the train!
  - author: late_again
    text: It is Thursday. My colleague asks where his Wednesday went.
  - author: moderately_ok
    text: Please do not upvote this. Please.
  - author: ship_it_shelby
    text: The question was what to press.
---
Force it:

```text
git push --force
```

--- answer
author: philippa_o
date: 2012-08-16
votes: 164
comments:
  - author: late_again
    text: I wish you had been awake.
---
Somebody pushed before you. The server has a commit that you do not have, and Git refuses to throw it away. That is a favour, although it does not feel like one at 5:52 pm.

Pull first. That puts their commit and yours together. Then push again:

```text
git pull
git push
```

If the pull reports a conflict, you both changed the same lines. That takes five minutes, and [there is a chapter about it](gitfordeadlines.example/6-both-of-you-were-right).

`--force` means "replace the shared history with mine". It is for people who know exactly whose work they are deleting.
