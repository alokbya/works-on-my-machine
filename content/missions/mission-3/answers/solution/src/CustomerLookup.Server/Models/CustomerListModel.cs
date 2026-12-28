using System.Collections.Generic;
using System.Linq;
using CustomerLookup.Core.Customers;

namespace CustomerLookup.Server.Models
{
    /// <summary>What CustomerList.tsx receives.</summary>
    public class CustomerListModel
    {
        public CustomerListModel(IEnumerable<Customer> customers)
        {
            Customers = customers.Select(customer => new CustomerRow(customer)).ToList();
        }

        public IList<CustomerRow> Customers { get; }
    }

    /// <summary>One row in the table of customers, as the page shows it.</summary>
    public class CustomerRow
    {
        public CustomerRow(Customer customer)
        {
            Id = customer.Id;
            Name = customer.Name;
            City = customer.City;
            CustomerSince = customer.CustomerSince;
            Branch = customer.Branch;
            LastContacted = customer.LastContactedOn?.ToString("yyyy-MM-dd") ?? "Never";
        }

        public int Id { get; }
        public string Name { get; }
        public string City { get; }
        public int CustomerSince { get; }
        public string Branch { get; }

        /// <summary>A day such as "2015-10-28", or "Never".</summary>
        public string LastContacted { get; }
    }
}
