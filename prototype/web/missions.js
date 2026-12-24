// The mission 1 and mission 2 examples from section 6 of INTENT.md: the bank's code, one correct fix,
// other correct fixes, and every wrong answer the document lists. The page and the automated check share this file.

const accountRepository = `using System;
using System.Collections.Generic;
using System.Linq;
using ThirdPrairie.Data;

public class Account
{
    public string Nickname { get; set; }
    public DateTime? ClosedOn { get; set; }
}

public static class AccountRepository
{
    public static List<Account> ForCustomer(int customerId)
    {
        return BankDatabase
            .Query("SELECT nickname, closed_on FROM accounts WHERE customer_id = ? ORDER BY id", customerId)
            .Select(row => new Account
            {
                Nickname = row.GetString("nickname"),
                ClosedOn = row.GetNullableDateTime("closed_on")
            })
            .ToList();
    }
}
`;

const customerPage = (body) => `using System;

public static class CustomerPage
{
    public static string ClosingDate(Account account)
    {
        ${body}
    }
}
`;

const customerPageTests = `using System.Linq;
using ThirdPrairie.Testing;

public class CustomerPageTests
{
    [Test]
    public void ClosedAccountShowsItsClosingDate()
    {
        var account = AccountRepository.ForCustomer(1).Single();
        Assert.AreEqual("Mar 7, 2014", CustomerPage.ClosingDate(account));
    }

    [Test]
    public void OpenAccountShowsOpen()
    {
        var account = AccountRepository.ForCustomer(2).Single();
        Assert.AreEqual("Open", CustomerPage.ClosingDate(account));
    }
}
`;

const transactionRepository = `using System;
using System.Collections.Generic;
using System.Linq;
using ThirdPrairie.Data;

public class Transaction
{
    public string Description { get; set; }
    public decimal Amount { get; set; }
    public DateTime PostedAt { get; set; }
}

public static class TransactionRepository
{
    public static List<Transaction> ForCustomer(int customerId)
    {
        return BankDatabase
            .Query("SELECT description, amount_cents, posted_at FROM transactions WHERE customer_id = ?", customerId)
            .Select(row => new Transaction
            {
                Description = row.GetString("description"),
                Amount = row.GetMoney("amount_cents"),
                PostedAt = row.GetDateTime("posted_at")
            })
            .ToList();
    }
}
`;

const statement = (filter) => `using System;
using System.Collections.Generic;
using System.Linq;

public static class Statement
{
    public static decimal Total(IEnumerable<Transaction> transactions, DateTime monthStart, DateTime monthEnd)
    {
        var inMonth = ${filter};
        return inMonth.Sum(t => t.Amount);
    }
}
`;

const statementTests = (total) => `using System;
using ThirdPrairie.Testing;

public class StatementTests
{
    [Test]
    public void OctoberTotalMatchesTheStatement()
    {
        var transactions = TransactionRepository.ForCustomer(3);
        var total = Statement.Total(transactions, new DateTime(2015, 10, 1), new DateTime(2015, 10, 31));
        Assert.AreEqual(${total}m, total);
    }
}
`;

const oldTests = statementTests("1114.50");
const updatedTests = statementTests("1052.26");

const mission1Version = (label, body, expect) => ({
  label,
  files: { "CustomerPage.cs": customerPage(body) },
  expect,
});

const mission2Version = (label, filter, expect, tests = updatedTests) => ({
  label,
  files: { "Statement.cs": statement(filter), "StatementTests.cs": tests },
  expect,
});

const pass = { outcome: "passed" };
const failsWith = (...text) => ({ outcome: "tests failed", text });
const doesNotCompile = (...text) => ({ outcome: "did not compile", text });

export const missions = {
  mission1: {
    label: "Mission 1: the customer page crashes",
    playerFile: "CustomerPage.cs",
    files: {
      "CustomerPage.cs": "",
      "AccountRepository.cs": accountRepository,
      "CustomerPageTests.cs": customerPageTests,
    },
    versions: {
      original: mission1Version(
        "Original code with the bug",
        `return account.ClosedOn.Value.ToString("MMM d, yyyy");`,
        failsWith("InvalidOperationException: Nullable object must have a value."),
      ),
      fix: mission1Version(
        "Correct fix from INTENT.md",
        `return account.ClosedOn?.ToString("MMM d, yyyy") ?? "Open";`,
        pass,
      ),
      fixWithHasValue: mission1Version(
        "Another correct fix: HasValue",
        `return account.ClosedOn.HasValue ? account.ClosedOn.Value.ToString("MMM d, yyyy") : "Open";`,
        pass,
      ),
      fixWithFormatting: mission1Version(
        "Another correct fix: string.Format with a culture",
        `if (account.ClosedOn == null) return "Open";
        return string.Format(System.Globalization.CultureInfo.GetCultureInfo("en-US"), "{0:MMM d, yyyy}", account.ClosedOn);`,
        pass,
      ),
      wrongNotAvailable: mission1Version(
        `Wrong: copy-and-paste answer that shows "N/A"`,
        `return account.ClosedOn?.ToString("MMM d, yyyy") ?? "N/A";`,
        failsWith(`Expected: "Open"  But was: "N/A"`),
      ),
      wrongDefaultValue: mission1Version(
        "Wrong: highest-voted answer, GetValueOrDefault()",
        `return account.ClosedOn.GetValueOrDefault().ToString("MMM d, yyyy");`,
        failsWith(`Expected: "Open"  But was: "Jan 1, 0001"`),
      ),
    },
  },

  mission2: {
    label: "Mission 2: the statement is missing transactions",
    playerFile: "Statement.cs",
    files: {
      "Statement.cs": "",
      "StatementTests.cs": oldTests,
      "TransactionRepository.cs": transactionRepository,
    },
    versions: {
      original: mission2Version(
        "Original code with the bug (the old test passes)",
        "transactions.Where(t => t.PostedAt >= monthStart && t.PostedAt <= monthEnd)",
        pass,
        oldTests,
      ),
      originalUpdatedTest: mission2Version(
        "Original code with the bug, test updated",
        "transactions.Where(t => t.PostedAt >= monthStart && t.PostedAt <= monthEnd)",
        failsWith("Expected: 1052.26  But was: 1114.50"),
      ),
      fixOldTest: mission2Version(
        "Correct fix, old test not updated yet",
        "transactions.Where(t => t.PostedAt >= monthStart && t.PostedAt < monthEnd.AddDays(1))",
        failsWith("Expected: 1114.50  But was: 1052.26"),
        oldTests,
      ),
      fix: mission2Version(
        "Correct fix from INTENT.md, test updated",
        "transactions.Where(t => t.PostedAt >= monthStart && t.PostedAt < monthEnd.AddDays(1))",
        pass,
      ),
      fixWithDate: mission2Version(
        "Another correct fix: compare only the date",
        "transactions.Where(t => t.PostedAt.Date >= monthStart && t.PostedAt.Date <= monthEnd)",
        pass,
      ),
      wrongShopNames: mission2Version(
        "Wrong: copy-and-paste answer from an online shop, unchanged",
        "orders.Where(o => o.OrderDate >= start && o.OrderDate < end.AddDays(1))",
        doesNotCompile("Statement.cs(9,23): error CS0103: The name 'orders' does not exist in the current context"),
      ),
      shopNamesChanged: mission2Version(
        "The online shop answer after the names are changed",
        "transactions.Where(o => o.PostedAt >= monthStart && o.PostedAt < monthEnd.AddDays(1))",
        pass,
      ),
      wrongMinutes: mission2Version(
        "Wrong: highest-voted answer, add 23 hours and 59 minutes",
        "transactions.Where(t => t.PostedAt >= monthStart && t.PostedAt <= monthEnd.AddHours(23).AddMinutes(59))",
        failsWith("Expected: 1052.26  But was: 1072.25"),
      ),
      wrongNextMidnight: mission2Version(
        "Wrong: outdated blog post, <= monthEnd.AddDays(1)",
        "transactions.Where(t => t.PostedAt >= monthStart && t.PostedAt <= monthEnd.AddDays(1))",
        failsWith("Expected: 1052.26  But was: 552.26"),
      ),
    },
  },

  limits: {
    label: "Limits: newer C#, endless loops",
    playerFile: "CustomerPage.cs",
    files: {
      "CustomerPage.cs": "",
      "AccountRepository.cs": accountRepository,
      "CustomerPageTests.cs": customerPageTests,
    },
    versions: {
      newerLanguage: mission1Version(
        "C# 9 syntax, which 2015 did not have",
        `return account.ClosedOn is not null ? account.ClosedOn.Value.ToString("MMM d, yyyy") : "Open";`,
        doesNotCompile("CustomerPage.cs(7,33): error CS8059: Feature 'pattern matching' is not available in C# 6."),
      ),
      endlessLoop: mission1Version(
        "Endless loop",
        `while (account.ClosedOn == null) { }
        return account.ClosedOn.Value.ToString("MMM d, yyyy");`,
        { outcome: "stopped", text: ["3 seconds"] },
      ),
      endlessMemory: mission1Version(
        "Endless loop that also fills memory",
        `var copies = new System.Collections.Generic.List<string>();
        while (true) { copies.Add(new string('x', 10000)); }`,
        { outcome: "stopped", text: [] },
      ),
      endlessRecursion: mission1Version(
        "Method that calls itself forever",
        "return ClosingDate(account);",
        { outcome: "stopped", text: [] },
      ),
    },
  },
};

/** All files of one version of a mission, as [name, text] pairs. */
export function filesFor(missionId, versionId) {
  const mission = missions[missionId];
  return { ...mission.files, ...mission.versions[versionId].files };
}
