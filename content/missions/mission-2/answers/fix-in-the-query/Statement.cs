using System;
using System.Collections.Generic;
using System.Linq;

public static class Statement
{
    public static decimal Total(IEnumerable<Transaction> transactions)
    {
        return transactions.Sum(t => t.Amount);
    }
}
