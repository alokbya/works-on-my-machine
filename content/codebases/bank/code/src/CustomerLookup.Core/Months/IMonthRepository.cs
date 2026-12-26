using System;
using System.Collections.Generic;

namespace CustomerLookup.Core.Months
{
    public interface IMonthRepository
    {
        /// <summary>The totals of the month that begins on a day, by the customers' names.</summary>
        IList<MonthTotal> Totals(DateTime monthStart);
    }
}
