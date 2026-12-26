using System;
using System.Collections.Generic;
using System.Linq;
using CustomerLookup.Core.Months;

namespace CustomerLookup.Server.Models
{
    /// <summary>What MonthPage.tsx receives.</summary>
    public class MonthModel
    {
        public MonthModel(DateTime monthStart, IEnumerable<MonthTotal> totals)
        {
            Month = monthStart.ToString("MMMM yyyy");
            Customers = totals.Select(total => new MonthRow(total)).ToList();
        }

        public string Month { get; }
        public IList<MonthRow> Customers { get; }
    }

    /// <summary>One row in the table of a month, as the page shows it.</summary>
    public class MonthRow
    {
        public MonthRow(MonthTotal total)
        {
            Id = total.CustomerId;
            Name = total.Name;
            Total = total.Total.ToString("C");
        }

        public int Id { get; }
        public string Name { get; }
        public string Total { get; }
    }
}
