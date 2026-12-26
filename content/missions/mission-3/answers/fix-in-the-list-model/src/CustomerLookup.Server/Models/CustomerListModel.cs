using System;
using System.Collections.Generic;
using System.Linq;
using CustomerLookup.Core.Customers;

namespace CustomerLookup.Server.Models
{
    /// <summary>What CustomerList.tsx receives.</summary>
    public class CustomerListModel
    {
        public CustomerListModel(IEnumerable<Customer> customers, IDictionary<int, DateTime?> contacts)
        {
            Customers = customers.Select(customer => new
            {
                customer.Id,
                customer.Name,
                customer.City,
                customer.Branch,
                customer.CustomerSince,
                Contacted = contacts[customer.Id].HasValue ? contacts[customer.Id].Value.ToString("yyyy-MM-dd") : "Never"
            });
        }

        public IEnumerable<object> Customers { get; }
    }
}
