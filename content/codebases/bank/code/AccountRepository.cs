using System;
using System.Collections.Generic;
using System.Linq;
using ThirdPrairie.Data;

public class Account
{
    public int Id { get; set; }
    public string Nickname { get; set; }
    public DateTime OpenedOn { get; set; }
    public DateTime? ClosedOn { get; set; }
}

/// <summary>Reads accounts from the database. Until last week, all of them came from the archive.</summary>
public static class AccountRepository
{
    public static List<Account> ForCustomer(int customerId)
    {
        return BankDatabase
            .Query("SELECT id, nickname, opened_on, closed_on FROM accounts WHERE customer_id = ? ORDER BY id", customerId)
            .Select(row => new Account
            {
                Id = row.GetInt32("id"),
                Nickname = row.GetString("nickname"),
                OpenedOn = row.GetDateTime("opened_on"),
                ClosedOn = row.GetNullableDateTime("closed_on")
            })
            .ToList();
    }
}
