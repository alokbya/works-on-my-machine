using System;
using System.Collections.Generic;
using System.Linq;

public static class Statement
{
    public static decimal Total(IEnumerable<Transaction> transactions, DateTime monthStart, DateTime monthEnd)
    {
        var inMonth = orders.Where(o => o.OrderDate >= start && o.OrderDate < end.AddDays(1));
        return inMonth.Sum(t => t.Amount);
    }
}
