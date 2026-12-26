using System;
using System.Collections.Generic;
using System.Linq;
using CustomerLookup.Core.Customers;

namespace CustomerLookup.Core.Branches
{
    /// <summary>Counts the customers of each branch.</summary>
    public class BranchReport
    {
        private readonly ICustomerRepository _customers;

        public BranchReport(ICustomerRepository customers)
        {
            _customers = customers;
        }

        /// <summary>All branches that have customers, by name.</summary>
        public IList<BranchShare> Shares()
        {
            var customers = _customers.All();

            return customers
                .GroupBy(customer => customer.Branch)
                .OrderBy(branch => branch.Key)
                .Select(branch => ShareOf(branch.Key, branch.Count(), customers.Count))
                .ToList();
        }

        private static BranchShare ShareOf(string branch, int customers, int allCustomers)
        {
            return new BranchShare
            {
                Branch = branch,
                Customers = customers,
                Percent = (decimal)Math.Round(100.0 * customers / allCustomers)
            };
        }
    }
}
