using System;
using System.Collections.Generic;
using System.Linq;

public static class Statement
{
    public static decimal Total(IEnumerable<Transaction> transactions, DateTime monthStart, DateTime monthEnd)
    {
        var inMonth = transactions.Where(o => o.PostedAt >= monthStart && o.PostedAt < monthEnd.AddDays(1));
        return inMonth.Sum(t => t.Amount);
    }
}
