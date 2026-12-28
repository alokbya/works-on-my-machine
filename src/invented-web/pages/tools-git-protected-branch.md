---
format: 1
address: heapunderflow.example/questions/48120
kind: question
title: "pre-receive hook declined: master is protected. From whom?"
author: one_more_push
date: 2015-06-09
votes: 58
tags: [git, push, branch]
usefulness: helpful
foundBy:
  - pre-receive hook declined
  - master is protected
  - remote rejected master
  - cannot push to master
  - only a pull request can change it
comments:
  - author: hollis_k
    text: From you.
  - author: one_more_push
    text: I have worked here for six years.
  - author: hollis_k
    text: They know.
---
Until yesterday I could push. Today the server says this:

```text
 ! [remote rejected] master -> master (pre-receive hook declined)
```

I have already committed everything, on `master`, as always. Is my work gone? Do I have to do all of it again?

--- answer
author: ship_it_shelby
date: 2015-06-09
votes: -11
comments:
  - author: philippa_o
    text: The server says no to that, too. That is why it is there.
---
Force it.

--- answer
author: philippa_o
date: 2015-06-10
votes: 73
accepted: true
comments:
  - author: one_more_push
    text: The commits were on the branch the whole time?
  - author: philippa_o
    text: They were on your computer the whole time. A branch is only a name for them.
---
Nothing is gone. The server only refuses the *name* that you push to. Give your commits another one:

```text
git checkout -b my-change
git push -u origin my-change
```

The new branch begins where you are, so it has all of your commits. Then it needs a pull request, unless your server opens one by itself, and somebody has to press Merge. That may be you.

Your own `master` still has the commits as well. They do no harm there. After the merge, `git checkout master` and `git pull` put everything back in order.
