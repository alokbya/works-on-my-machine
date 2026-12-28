using System.Linq;
using CustomerLookup.Core.Branches;
using CustomerLookup.Data;
using CustomerLookup.Server.Models;
using ThirdPrairie.Testing;

namespace CustomerLookup.Tests
{
    public class BranchPageTests
    {
        private readonly BranchListModel _page =
            new BranchListModel(new BranchReport(new CustomerRepository(TestDatabase.Open())).Shares());

        [Test]
        public void EveryCustomerBelongsToABranch()
        {
            Assert.AreEqual(12, _page.Branches.Sum(branch => branch.Customers));
        }

        [Test]
        public void MainStreetHasFiveOfTwelveCustomers()
        {
            var mainStreet = _page.Branches.Single(branch => branch.Name == "Main Street");
            Assert.AreEqual("42%", mainStreet.Share);
        }

        [Test]
        public void TheSharesOfAllBranchesMakeAWholeBank()
        {
            var shares = _page.Branches.Select(branch => branch.Name + " " + branch.Share);
            Assert.AreEqual("Depot Road 25%, Grain Exchange 33%, Main Street 42%", string.Join(", ", shares));
        }
    }
}
