using System.Collections.Generic;

namespace CustomerLookup.Core.Accounts
{
    public interface IAccountRepository
    {
        /// <summary>All accounts of one customer, oldest first.</summary>
        IList<Account> ForCustomer(int customerId);
    }
}
