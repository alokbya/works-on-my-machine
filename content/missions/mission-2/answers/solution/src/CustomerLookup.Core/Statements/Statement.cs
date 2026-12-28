using System;
using System.Collections.Generic;
using System.Linq;
using CustomerLookup.Core.Customers;

namespace CustomerLookup.Core.Statements
{
    /// <summary>One customer's money in one month.</summary>
    public class Statement
    {
        public Customer Customer { get; set; }
        public DateTime MonthStart { get; set; }
        public DateTime MonthEnd { get; set; }
        public decimal Total { get; set; }

        /// <summary>Adds up the transactions of one month.</summary>
        public static decimal TotalOf(IEnumerable<Transaction> transactions, DateTime monthStart, DateTime monthEnd)
        {
            // monthEnd is the midnight at which the last day begins, and that day still belongs to the month.
            var nextMonthStart = monthEnd.AddDays(1);
            var inMonth = transactions.Where(t => t.PostedAt >= monthStart && t.PostedAt < nextMonthStart);
            return inMonth.Sum(t => t.Amount);
        }
    }
}
