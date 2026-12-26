using System.Collections.Generic;
using System.Linq;
using CustomerLookup.Core.Branches;

namespace CustomerLookup.Server.Models
{
    /// <summary>What BranchList.tsx receives.</summary>
    public class BranchListModel
    {
        public BranchListModel(IEnumerable<BranchShare> shares)
        {
            var all = shares.Sum(share => share.Customers);
            Branches = shares.Select(share => new BranchRow(share, all)).ToList();
        }

        public IList<BranchRow> Branches { get; }
    }

    /// <summary>One row in the table of branches, as the page shows it.</summary>
    public class BranchRow
    {
        public BranchRow(BranchShare share, int allCustomers)
        {
            Name = share.Branch;
            Customers = share.Customers;
            Share = (share.Customers * 100m / allCustomers).ToString("0") + "%";
        }

        public string Name { get; }
        public int Customers { get; }

        /// <summary>In whole percent, such as "17%".</summary>
        public string Share { get; }
    }
}
