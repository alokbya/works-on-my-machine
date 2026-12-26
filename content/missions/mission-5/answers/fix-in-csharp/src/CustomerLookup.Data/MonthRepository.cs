using System;
using System.Collections.Generic;
using System.Linq;
using CustomerLookup.Core.Months;
using ThirdPrairie.Data;

namespace CustomerLookup.Data
{
    /// <summary>Lets the database add up a whole month, because it is good at that.</summary>
    public class MonthRepository : IMonthRepository
    {
        // The first question mark is the start of the month, and the second one is the start of the next month.
        private const string TotalsOfOneMonth = @"
            SELECT c.id, c.name, SUM(t.amount_cents) AS total_cents
            FROM customers c
            JOIN transactions t ON t.customer_id = c.id
            WHERE t.posted_at >= ? AND t.posted_at < ?
            GROUP BY c.id, c.name
            ORDER BY c.name";

        private readonly Database _database;

        public MonthRepository(Database database)
        {
            _database = database;
        }

        public IList<MonthTotal> Totals(DateTime monthStart)
        {
            var totals = _database
                .Query(TotalsOfOneMonth, monthStart, monthStart.AddMonths(1))
                .Select(row => new MonthTotal
                {
                    CustomerId = row.GetInt32("id"),
                    Name = row.GetString("name"),
                    Total = row.GetMoney("total_cents")
                })
                .ToList();

            foreach (var customer in new CustomerRepository(_database).All())
            {
                if (!totals.Any(total => total.CustomerId == customer.Id))
                {
                    totals.Add(new MonthTotal { CustomerId = customer.Id, Name = customer.Name });
                }
            }

            return totals.OrderBy(total => total.Name).ToList();
        }
    }
}
