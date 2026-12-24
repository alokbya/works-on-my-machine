# Web page files

Each page of the invented web is one Markdown file in [src/invented-web/pages](../src/invented-web/pages). [example-greeting.md](../src/invented-web/pages/example-greeting.md) shows every part. `npm run check -- content` checks all pages.

```
---
address: heapunderflow.example/questions/20417
title: How do I put a comma between two strings?
…
---
The question, in Markdown.

--- answer
author: quarterback_dev
…
---
The answer, in Markdown.
```

A file name can be anything. A page may not use a line of only `---` in its text.

## The header of a page

| Field | Meaning |
|---|---|
| `format` | Always `1` |
| `address` | Unique, in small letters, and always ending in `.example` before the first slash. Nobody can own such an address, so no page can point to a real website |
| `kind` | `question`, `blog`, `documentation` or `other` |
| `title`, `author`, `date` | The date is 17 November 2015 or earlier |
| `usefulness` | `helpful`, `outdated`, `wrong`, `duplicate` or `unrelated` (WEB-1). The player never sees this |
| `foundBy` | Searches that must find the page, such as an exact error message (WEB-5) |
| `votes` | Only for questions |
| `tags`, `comments` | Optional. A comment has an `author` and a `text` |
| `duplicateOf` | Only for a duplicate: the address of the other question |
| `leadsTo` | Which mission answers a reader ends up with. See below |

An answer has `author`, `date`, `votes`, and optionally `accepted: true`, `comments` and `leadsTo`.

## leadsTo connects pages to missions

```yaml
leadsTo:
  - mission: mission-2
    answer: fix
    edit: change the names to transactions, monthStart and monthEnd
```

`answer` is an id from the mission's `answers.json`, so the C# compiler proves what happens to a player who follows the page. `edit` says what the player must change before the copied code works (WEB-3). Leave it out when there is nothing to copy. As long as nobody has written the mission, `answer` must be one of the agreed ids in `ANSWER_IDS` in [src/shared/missions.ts](../src/shared/missions.ts).

## Links

`[like this](heapunderflow.example/questions/20417)`. Every link must lead to a page that exists, to the search engine `lookabout.example`, or to the bank's test site `test.thirdprairie.example`. Links to real websites are not allowed, and neither are the names of real companies and products (firm rule 4). The check knows about 30 of the most likely names, not every one.
