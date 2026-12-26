using System.Collections.Generic;

namespace CustomerLookup.Core.Statements
{
    public interface ITransactionRepository
    {
        /// <summary>Every transaction of one customer, from all years.</summary>
        IList<Transaction> ForCustomer(int customerId);
    }
}
