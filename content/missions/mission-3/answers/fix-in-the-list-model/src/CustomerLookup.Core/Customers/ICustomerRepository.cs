using System;
using System.Collections.Generic;

namespace CustomerLookup.Core.Customers
{
    public interface ICustomerRepository
    {
        /// <summary>All customers, by name.</summary>
        IList<Customer> All();

        /// <summary>Returns null if there is no such customer.</summary>
        Customer Find(int id);

        /// <summary>When somebody last talked to each customer, by the number of the customer.</summary>
        IDictionary<int, DateTime?> LastContacts();
    }
}
