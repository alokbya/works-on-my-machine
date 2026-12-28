# Solutions

**This page gives everything away.** Each mission is folded up, so you can open one without seeing the others.

This is one good solution for each mission: what a senior engineer would push, with its tests. Other solutions are just as right, and the game accepts them all (rule 3 in [INTENT.md](../INTENT.md)). Players never see this page or its code: the website leaves out every `answers/` folder, and `npm run check -- website` looks for the solutions in the finished files.

The code is in `content/missions/<mission>/answers/solution`, with only the files that change. `npm run check -- compiler` makes sure that each solution

- compiles, passes all tests, and closes the ticket,
- gives Marcus nothing to ask about,
- brings tests that fail for the original code, and for every wrong answer in `answers.json`.

## Mission 1: Customer page crashes for some customers (TP-1042)

<details>
<summary>Show the solution</summary>

**What is wrong.** An open account has no closing date, so `ClosedOn` is `null`. `ClosedOn.Value` throws an exception for `null`.

**The solution**, in [AccountRow.cs](../content/missions/mission-1/answers/solution/src/CustomerLookup.Server/Models/AccountRow.cs):

```csharp
return account.ClosedOn?.ToString("MMM d, yyyy") ?? "Open";
```

**Why this way.** One line says both cases: the date if there is one, and `Open` otherwise. `AccountRow` already decides how an account looks on the page, so the word `Open` belongs there and not in the database or in React.

**Tests.** None are new. Gwen's failing test, `OpenAccountShowsOpen`, turns green, and `ClosedAccountShowsItsClosingDate` was there before. Together they cover both cases.

**Also right.** `HasValue` with `? :` does the same in more words.

</details>

## Mission 2: October statement doesn't match what the branch calculated (TP-1047)

<details>
<summary>Show the solution</summary>

**What is wrong.** `monthEnd` is October 31 at midnight, which is when that day begins. `PostedAt <= monthEnd` therefore leaves out nearly everything from the last day. The old test expected the wrong total, so it passed.

**The solution**, in [Statement.cs](../content/missions/mission-2/answers/solution/src/CustomerLookup.Core/Statements/Statement.cs):

```csharp
// monthEnd is the midnight at which the last day begins, and that day still belongs to the month.
var nextMonthStart = monthEnd.AddDays(1);
var inMonth = transactions.Where(t => t.PostedAt >= monthStart && t.PostedAt < nextMonthStart);
return inMonth.Sum(t => t.Amount);
```

**Why this way.** "Before the next month begins" is exact, however precise the times are. 23:59:59 is not: something can still happen in the last second. `MonthEnd` itself stays the last day of the month, because that is what it is called.

**Tests**, in [StatementTests.cs](../content/missions/mission-2/answers/solution/tests/CustomerLookup.Tests/StatementTests.cs):

- `OctoberTotalMatchesTheStatement` now expects the $1,052.26 that the branch calculated.
- `AMonthEndsWhenTheNextOneBegins` is new. It has one transaction on each side of both ends of the month. Each has a different amount, so the total shows which ones were counted. It needs no database.

**Also right.** The database could pick the month's transactions, as `MonthRepository` does. That would read fewer rows, but it changes an interface and three more files. For one customer's transactions, a small fix is worth more. If statements ever get slow, that is a ticket of its own.

</details>

## Mission 3: Show in the customer list when we last contacted each customer (TP-1051)

<details>
<summary>Show the solution</summary>

**What is missing.** The database has `last_contacted_on`, but nothing reads it. The date has to get from there through C# to the page, and it is `NULL` for customers who were never contacted.

**The solution** has four steps, one in each layer.

[Customer.cs](../content/missions/mission-3/answers/solution/src/CustomerLookup.Core/Customers/Customer.cs) gets the date, which may be missing:

```csharp
/// <summary>When somebody last talked to the customer, or null for never.</summary>
public DateTime? LastContactedOn { get; set; }
```

[CustomerRepository.cs](../content/missions/mission-3/answers/solution/src/CustomerLookup.Data/CustomerRepository.cs) adds the column to its `SELECT`, and reads it:

```csharp
LastContactedOn = row.GetNullableDateTime("last_contacted_on")
```

[CustomerListModel.cs](../content/missions/mission-3/answers/solution/src/CustomerLookup.Server/Models/CustomerListModel.cs) gets a `CustomerRow`, which writes the text:

```csharp
LastContacted = customer.LastContactedOn?.ToString("yyyy-MM-dd") ?? "Never";
```

[CustomerList.tsx](../content/missions/mission-3/answers/solution/src/CustomerLookup.Pages/pages/CustomerList.tsx) shows it in the last column, after the one that Sam added at the same time:

```tsx
<td>{customer.lastContacted}</td>
```

**Why this way.** Accounts, branches, months and certificates already have a row class that decides what the page shows. The customer list was the only one without. With a `CustomerRow`, the page never sees a `null`, and C# can test the text. The bank has no tests for its React pages.

**Tests**, in the new [CustomerListTests.cs](../content/missions/mission-3/answers/solution/tests/CustomerLookup.Tests/CustomerListTests.cs): a customer with a date shows the day without the time, and a customer without one shows `Never`. Both read from the database, so they also notice a forgotten column.

**Also right.** A small function in `CustomerList.tsx` that turns the text into a day, or into `Never`. It is shorter, but nothing tests it.

</details>

## Mission 4: Every branch has 0% of the customers (TP-1043)

<details>
<summary>Show the solution</summary>

**What is wrong.** `customers / allCustomers` divides two whole numbers, and C# drops everything after the point. 5 / 12 is 0, and 0 times 100 is still 0.

**The solution**, in [BranchReport.cs](../content/missions/mission-4/answers/solution/src/CustomerLookup.Core/Branches/BranchReport.cs):

```csharp
Percent = 100m * customers / allCustomers
```

**Why this way.** `100m` is a `decimal`, so the whole calculation is one, and nothing is lost before the division. `Percent` was a `decimal` all along. Rounding stays in `BranchRow`, which already writes whole percent. `allCustomers` cannot be 0, because a branch is only in the list if it has a customer.

**Tests**, in [BranchPageTests.cs](../content/missions/mission-4/answers/solution/tests/CustomerLookup.Tests/BranchPageTests.cs): Gwen's failing test for Main Street turns green. `TheSharesOfAllBranchesMakeAWholeBank` is new, and checks the other two branches as well, because the ticket says that all three make 100%.

**Also right.** `(decimal)customers / allCustomers * 100`. A cast around the finished division is wrong, because it comes too late.

</details>

## Mission 5: The month page leaves out customers (TP-1048)

<details>
<summary>Show the solution</summary>

**What is wrong.** `JOIN` only keeps customers who have a transaction. `LEFT JOIN` alone does not help: the dates of a customer without transactions are `NULL`, and `WHERE` removes that customer again.

**The solution**, in [MonthRepository.cs](../content/missions/mission-5/answers/solution/src/CustomerLookup.Data/MonthRepository.cs):

```sql
SELECT c.id, c.name, COALESCE(SUM(t.amount_cents), 0) AS total_cents
FROM customers c
LEFT JOIN transactions t ON t.customer_id = c.id
    AND t.posted_at >= ? AND t.posted_at < ?
GROUP BY c.id, c.name
ORDER BY c.name
```

**Why this way.** In `ON`, the dates decide which transactions are added up. In `WHERE`, they decide which customers are listed. `COALESCE` is there because the sum of nothing is `NULL` and not 0. It stays one query, and the C# below it does not change. A comment says why the dates are in `ON`, because the next person will want to move them.

**Tests**, in [MonthTests.cs](../content/missions/mission-5/answers/solution/tests/CustomerLookup.Tests/MonthTests.cs):

- `ACustomerWithTransactionsOnlyInOtherMonthsHasATotalOfZero` uses September, and a customer who only has transactions in October.
- `EveryMonthListsEveryCustomerOnce` compares four months with the list of all customers, because the ticket says that other months leave out other people.
- `AddsUpTheTransactionsOfOneCustomer` stays as it is.

**Also right.** A query inside the query for each total, or `SUM(CASE WHEN ...)`. `OR t.posted_at IS NULL` in `WHERE` is wrong: it forgets customers who only have transactions in other months.

</details>

## Mission 6: Interest on certificates is four cents short (TP-1053)

<details>
<summary>Show the solution</summary>

**What is wrong.** Two things, and fixing only one is not enough:

1. `Math.Round` sends half a cent to the nearest even cent, so 4.125 becomes 4.12. The contract says that the customer gets the whole cent.
2. A `double` cannot hold most amounts exactly. 4.275 is really a tiny bit less, and then it is not half a cent any more.

**The solution** calculates in `decimal`, from the database on. [Certificate.cs](../content/missions/mission-6/answers/solution/src/CustomerLookup.Core/Certificates/Certificate.cs) and [CertificateRepository.cs](../content/missions/mission-6/answers/solution/src/CustomerLookup.Data/CertificateRepository.cs):

```csharp
public decimal YearlyRate { get; set; }
YearlyRate = row.GetDecimal("yearly_rate")
```

[Interest.cs](../content/missions/mission-6/answers/solution/src/CustomerLookup.Core/Certificates/Interest.cs):

```csharp
var interest = certificate.Amount * certificate.YearlyRate / 100 / 12;
return Math.Round(interest, 2, MidpointRounding.AwayFromZero);
```

**Why this way.** Money and rates are decimal numbers, so `decimal` holds them exactly. With the right type on `Certificate`, both casts disappear, and nobody else can calculate with a `double` by accident. The page's total was already the sum of the rounded amounts, as the contract says, so it does not change.

**Tests**, in [InterestTests.cs](../content/missions/mission-6/answers/solution/tests/CustomerLookup.Tests/InterestTests.cs):

- `HalfACentGoesToTheCustomer` has one amount for each of the two mistakes.
- `LessThanHalfACentIsDropped` notices code that always rounds up.
- `TheTotalIsWhatAccountingSays` expects the $90.84 from the ticket.
- `EveryMonthPaysATwelfthOfTheYearlyInterest` stays, with its rate as a `decimal`.

**Also right.** Converting the rate to `decimal` only inside `Interest`. That changes one file, but leaves the wrong type for the next person.

</details>
