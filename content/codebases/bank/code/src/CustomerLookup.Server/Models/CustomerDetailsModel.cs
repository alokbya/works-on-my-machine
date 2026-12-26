using System.Collections.Generic;
using System.Linq;
using CustomerLookup.Core.Accounts;
using CustomerLookup.Core.Customers;

namespace CustomerLookup.Server.Models
{
    /// <summary>What CustomerPage.tsx receives.</summary>
    public class CustomerDetailsModel
    {
        public CustomerDetailsModel(Customer customer, IEnumerable<Account> accounts)
        {
            Customer = customer;
            Accounts = accounts.Select(account => new AccountRow(account)).ToList();
        }

        public Customer Customer { get; }
        public IList<AccountRow> Accounts { get; }
    }
}
