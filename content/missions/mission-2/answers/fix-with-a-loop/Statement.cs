using System;
using System.Collections.Generic;
using System.Linq;

public static class Statement
{
    public static decimal Total(IEnumerable<Transaction> transactions, DateTime monthStart, DateTime monthEnd)
    {
        var nextMonth = monthEnd.AddDays(1);
        decimal total = 0;
        foreach (var transaction in transactions)
        {
            if (transaction.PostedAt >= monthStart && transaction.PostedAt < nextMonth)
            {
                total += transaction.Amount;
            }
        }

        return total;
    }
}
