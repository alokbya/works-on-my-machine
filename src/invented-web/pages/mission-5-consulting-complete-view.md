---
format: 1
address: northwharf-consulting.example/insights/complete-customer-view
kind: blog
title: Achieving a Complete View of Your Customer Base
author: Bradley Thornquist, Senior Principal
date: 2009-05-04
usefulness: outdated
foundBy:
  - complete list of customers report
  - customers with no activity this month
  - sql OR IS NULL left join
leadsTo:
  - mission: mission-5
    answer: or-is-null
comments:
  - author: J. Whitlock
    text: "We used this for the first month after opening, and it was fine. Now the report loses every customer who was active in an earlier month, but not in this one. That is most of them."
  - author: Northwharf Consulting
    text: "Thank you for your interest in Northwharf Consulting! A member of our team will reach out to you shortly."
  - author: J. Whitlock
    text: You said that last time.
---
What does your organization know about the customers it does *not* hear from? At Northwharf, we call them the Silent Segment. In most reports, they are simply missing.

Our proven approach brings them back in two steps. First, we include all customers with a `LEFT JOIN`. Then, we empower the filter to accept customers without any transactions:

```sql
SELECT customers.name, SUM(transactions.amount_cents) AS total
FROM customers
LEFT JOIN transactions ON transactions.customer_id = customers.id
WHERE (transactions.posted_at >= '2009-04-01' AND transactions.posted_at < '2009-05-01')
   OR transactions.posted_at IS NULL
GROUP BY customers.id, customers.name;
```

This solution was developed for the launch of a new savings bank and delivered complete reports from its very first month. We have had no feedback since.

### Key takeaways

- Every customer is an opportunity, even a silent one.
- An empty value is not a problem. It is a conversation.
- Completeness is a mindset.

To discover *your* Silent Segment, contact one of our Senior Principals.
