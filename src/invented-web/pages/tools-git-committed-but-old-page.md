---
format: 1
address: heapunderflow.example/questions/33518
kind: question
title: I committed my fix but the test site still shows the old page
author: refresh_refresh
date: 2013-03-19
votes: 12
tags: [git, deployment]
usefulness: helpful
foundBy:
  - committed but nothing changed
  - test site still shows old version
  - fix is not deployed
comments:
  - author: hollis_k
    text: Did you push?
  - author: refresh_refresh
    text: I committed.
  - author: hollis_k
    text: Did you push?
---
The fix is right. It builds here, the tests pass here, and I have committed it. On the test site I still see the old page. I have refreshed it about forty times. I have refreshed it angrily.

--- answer
author: refresh_refresh
date: 2013-03-19
votes: -3
comments:
  - author: nightshift_nora
    text: How?
  - author: paste_and_pray
    text: HOW?
---
Never mind, fixed it.

--- answer
author: nightshift_nora
date: 2013-03-21
votes: 29
---
For everybody who finds this in two years, in this order:

1. **Did you push?** A commit stays on your own computer until you do.
2. **Is it on the branch that gets deployed?** That is usually `master`, and only `master`. A branch has to be merged first, and an open pull request is not merged. It is only open.
3. **Is the build finished?** The build server needs a moment. It is not ignoring you, there is a queue.
4. **Did the build pass?** When a test fails, nothing is deployed, and the test site keeps the last version that worked. Open the log. It says which test.
5. **Is it the page you think it is?** Look at the address. I once fixed customer 21 for an hour and looked at customer 12.
