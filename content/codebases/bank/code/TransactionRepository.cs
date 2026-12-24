using System;
using System.Collections.Generic;
using System.Linq;
using ThirdPrairie.Data;

public class Transaction
{
    public string Description { get; set; }
    public decimal Amount { get; set; }
    public DateTime PostedAt { get; set; }
}

/// <summary>Reads transactions from the database.</summary>
public static class TransactionRepository
{
    public static List<Transaction> ForCustomer(int customerId)
    {
        return BankDatabase
            .Query("SELECT description, amount_cents, posted_at FROM transactions WHERE customer_id = ? ORDER BY posted_at", customerId)
            .Select(row => new Transaction
            {
                Description = row.GetString("description"),
                Amount = row.GetMoney("amount_cents"),
                PostedAt = row.GetDateTime("posted_at")
            })
            .ToList();
    }
}
