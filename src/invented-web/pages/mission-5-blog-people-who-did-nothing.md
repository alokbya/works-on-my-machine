---
format: 1
address: rowsandregrets.example/the-people-who-did-nothing
kind: blog
title: The people who did nothing
author: Ingrid Vance
date: 2015-06-08
tags: [sql, detective work]
usefulness: helpful
foundBy:
  - people missing from a report
  - missing people in a report
  - rows missing from sql result
leadsTo:
  - mission: mission-5
    answer: fix
    edit: "use the bank's tables, and turn an empty sum into 0"
comments:
  - author: Tomasz
    text: I've counted my reports. Two of them are missing people, and one is missing me.
  - author: Priya N.
    text: What did the 14 patients say?
  - author: Ingrid Vance
    text: That they felt fine. That was the reason.
---
Wrong numbers are easy. Somebody always notices a wrong number. What nobody notices is a row that isn't there, because there's nothing to look at.

Last month, the nurses asked for a list of all patients and how often each of them came in April. They got a list. They used it for three weeks. Then somebody asked about Mr. Body, who has been a patient since 1988, and he wasn't on it. He hadn't come in April. He had also not come in May, because nobody had called him, because he wasn't on the list.

Here is my whole method for missing people. **Count twice.** First the people:

```sql
SELECT COUNT(*) FROM patients;
```

Then the rows of the report. If the second number is smaller, somebody has fallen out, and the only question is where. Take the query apart and count after each piece. First only the `FROM`. Then the join. Then the `WHERE`. The piece after which the number drops is your piece.

Mine dropped twice. The first time was the join, and I knew that one. Then I had a `LEFT JOIN` and was proud of it, and the number dropped *again*, at the `WHERE`. It asked for a visit in April. Mr. Body had no visit, so he had no date, so he was out.

A question about visits belongs to the visits:

```sql
SELECT patients.name, COUNT(visits.arrived_at) AS came
FROM patients
LEFT JOIN visits ON visits.patient_id = patients.id
    AND visits.arrived_at >= '2015-04-01' AND visits.arrived_at < '2015-05-01'
GROUP BY patients.id, patients.name;
```

Now both numbers are the same, and Mr. Body has a 0. We called him. He said that it was about time.
