---
format: 1
address: northwharf-consulting.example/insights/month-end-reporting
kind: blog
title: Best Practices for Robust Month-End Reporting
author: Bradley Thornquist, Senior Principal
date: 2008-03-17
usefulness: outdated
foundBy:
  - month end reporting best practices
  - "PostedAt <= monthEnd.AddDays(1)"
  - monthly statement date range transactions
leadsTo:
  - mission: mission-2
    answer: first-of-next-month
comments:
  - author: J. Whitlock
    text: "Since our bank began to post scheduled payments at exactly midnight, this counts everything from the 1st twice: once in each month. Is there an updated version of this article?"
  - author: Northwharf Consulting
    text: "Thank you for your interest in Northwharf Consulting! A member of our team will reach out to you shortly."
  - author: J. Whitlock
    text: That was in 2011.
---
At Northwharf, we partner with leading financial institutions on their reporting journey. Time and again, our clients ask one question: *why is the last day of the month missing from my statement?*

The answer is simple. In modern systems, a date without a time refers to the start of that day. A robust solution therefore extends the reporting window by one day:

```csharp
transactions.Where(t => t.PostedAt >= monthStart
    && t.PostedAt <= monthEnd.AddDays(1))
```

This best-in-class approach has been validated across multiple engagements. All of these clients process their transactions in one nightly batch at 9 pm, in line with industry standards that we do not expect to change.

### Key takeaways

- Align stakeholders on what a month is.
- Extend the window by one day.
- Reporting is a journey, not a destination.

To discover how Northwharf can transform *your* month-end, contact one of our Senior Principals.
