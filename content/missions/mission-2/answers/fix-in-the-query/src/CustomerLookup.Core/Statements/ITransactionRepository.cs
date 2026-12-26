using System;
using System.Collections.Generic;

namespace CustomerLookup.Core.Statements
{
    public interface ITransactionRepository
    {
        /// <summary>What one customer did in the month that begins on a day.</summary>
        IList<Transaction> ForMonth(int customerId, DateTime monthStart);
    }
}
