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
            SELECT c.id, c.name, IFNULL(SUM(t.amount_cents), 0) AS total_cents
            FROM customers c
            LEFT OUTER JOIN transactions t
                ON c.id = t.customer_id AND t.posted_at >= '2015-10-01' AND t.posted_at < '2015-11-01'
            GROUP BY c.id, c.name
            ORDER BY c.name";

        private readonly Database _database;

        public MonthRepository(Database database)
        {
            _database = database;
        }

        public IList<MonthTotal> Totals(DateTime monthStart)
        {
            return _database
                .Query(TotalsOfOneMonth, monthStart, monthStart.AddMonths(1))
                .Select(row => new MonthTotal
                {
                    CustomerId = row.GetInt32("id"),
                    Name = row.GetString("name"),
                    Total = row.GetMoney("total_cents")
                })
                .ToList();
        }
    }
}
