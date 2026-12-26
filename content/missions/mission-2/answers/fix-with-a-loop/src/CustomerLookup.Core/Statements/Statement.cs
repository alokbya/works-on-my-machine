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
}
