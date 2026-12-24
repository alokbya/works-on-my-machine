using System;
using System.Collections.Generic;
using System.Linq;

public static class Statement
{
    public static decimal Total(IEnumerable<Transaction> transactions, DateTime monthStart, DateTime monthEnd)
    {
        var inMonth = transactions.Where(t => t.PostedAt.Date >= monthStart && t.PostedAt.Date <= monthEnd);
        return inMonth.Sum(t => t.Amount);
    }
}
