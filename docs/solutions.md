# Solutions

**This page gives everything away.** Each mission is folded up, so you can open one without seeing the others. The pull requests of coworkers are at the end, folded up as well.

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

## Mission 7: Update Rungs to version 2, and end the wire prices at $50,000 (TP-1056)

<details>
<summary>Show the solution</summary>

**What is wrong.** Nothing, until the update. In version 1 of `Rungs`, a limit belonged to the rung below it. In version 2, it belongs to the rung above. `UpTo` still compiles, with a warning, and now a wire of exactly $1,000.00 costs $25.00. Two tests notice, because they ask for a number that is exactly on a limit. Those tests are right, and the code has to change.

**The update** is `pack update Rungs`, or the Packages tab in Studio. It changes the version in [packages.config](../content/missions/mission-7/answers/solution/src/CustomerLookup.Core/packages.config) and [CustomerLookup.Core.csproj](../content/missions/mission-7/answers/solution/src/CustomerLookup.Core/CustomerLookup.Core.csproj).

**The solution**, in [WireFee.cs](../content/missions/mission-7/answers/solution/src/CustomerLookup.Core/Wires/WireFee.cs):

```csharp
private static readonly Ladder<decimal> PriceList = new Ladder<decimal>()
    .From(0m, 15m)
    .Above(1000m, 25m)
    .Above(10000m, 40m)
    .Until(50000m);
```

```csharp
public static decimal? For(decimal amount)
{
    decimal fee;
    return PriceList.TryFind(amount, out fee) ? fee : (decimal?)null;
}
```

[WireModel.cs](../content/missions/mission-7/answers/solution/src/CustomerLookup.Server/Models/WireModel.cs):

```csharp
Fee = WireFee.For(amount)?.ToString("C") ?? "Ask the wire desk";
```

**Why this way.** The ladder now reads like the printed list: from 0, above 1,000, above 10,000, until 50,000. A missing fee is `null` and not 0, so nobody can mistake it for a price, and the compiler makes every caller think about it. The words for the page are in the model, next to the formatting of the fee.

**Tests**, in [WireFeeTests.cs](../content/missions/mission-7/answers/solution/tests/CustomerLookup.Tests/WireFeeTests.cs):

- `UpToOneThousandDollarsItIsFifteen` and `UpToTenThousandDollarsItIsTwentyFive` stay as they are. They found the change.
- `AboveTenThousandDollarsItIsForty` asked for a wire of $75,000, which has no fee anymore. It now asks for the last wire that has one, $49,999.99.
- `FromFiftyThousandDollarsTheWireDeskDecides` is the test that the ticket asks for. Together with the one above, it stands on both sides of the new limit.
- `ThePageSendsPeopleToTheWireDesk` checks the words, on both sides too.

**Also right.** `From(1000.01m, 25m)` one cent later, an `if` in front of a ladder without an end, a ladder that counts cents, `Find` with a `catch` for `OffTheLadderException`, or the words in the React page.

**How the game knows that there is a test.** It moves $50,000 by one cent, up and down, and runs the player's own tests each time. If all of them pass, the test is missing, and the ticket says so. A test that only asks for $75,000, or only for $50,000, isn't enough. See `limitTest` in [mission-format.md](mission-format.md).

</details>

## Coworkers' pull requests

The player can review these (PC-14). Each fold says whether there is a mistake, and which remarks count. The code is in `content/coworker-requests`, and `npm run check -- compiler` runs it to prove all of this.

### nightly-job #118: Ask the file share three times

<details>
<summary>Show what Marcus noticed</summary>

**There is a mistake.** After the third failure, `Read` in `PaymentFile.cs` returns an empty list. `PostPayments` then writes "0 payments", marks the day as done, and the job turns green. A whole day of card payments is missing, and nobody hears about it.

**What counts.** "Silent" or "wrong result" on any line from the `for` to the `return` in `PaymentFile.cs`, or in `PostPayments.cs` from the call of `Read` to the line for the log. "Silent" on the new test, which never tries three failures.

**The correction** lets the third exception out. The `when` belongs to C# 6:

```csharp
catch (IOException) when (attempt < Attempts)
```

The loop has no end of its own anymore, so the compiler does not ask for a `return` after it. A new test, `StopsTheJobWhenTheShareStaysAway`, proves it.

</details>

### nightly-job #121: Let the paper fee survive a second start

<details>
<summary>Show what Marcus noticed</summary>

**There is no mistake.** `NOT EXISTS` looks for a fee with the same account and the same month, so a second start charges nobody twice, and an account that was missed the first time still gets its fee. A unique index on both columns protects the table, too.

</details>

### loan-application #64: Show the newest loan applications first

<details>
<summary>Show what Marcus noticed</summary>

**There is a mistake.** `ReceivedOn` is a text such as "11/16/2015", and `localeCompare` sorts texts by their letters. So 9/30 comes before 11/16, because 9 is after 1. The order is only right as long as all dates have the same number of digits and are in the same year.

**What counts.** "Wrong result" on the function that sorts, on the place that calls it, on the cell with the date, or on `ReceivedOn` in `ApplicationListModel.cs`, where the date turns into a text.

**The correction** sorts on the server, where it is still a date:

```csharp
.OrderByDescending(application => application.ReceivedOn)
```

</details>

### loan-application #67: Show only the end of the account number

<details>
<summary>Show what Marcus noticed</summary>

**There is no mistake.** The query already cuts the number with `substr(account_number, -4)`, so the full number never reaches the server's model, the page, or the browser's developer tools. A page that receives the whole number and only hides it would be a mistake.

</details>
