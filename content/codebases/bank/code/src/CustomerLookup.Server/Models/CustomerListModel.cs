using System.Collections.Generic;
using CustomerLookup.Core.Customers;

namespace CustomerLookup.Server.Models
{
    /// <summary>What CustomerList.tsx receives.</summary>
    public class CustomerListModel
    {
        public CustomerListModel(IEnumerable<Customer> customers)
        {
            Customers = customers;
        }

        public IEnumerable<Customer> Customers { get; }
    }
}
