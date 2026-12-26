using System.Linq;
using CustomerLookup.Data;
using CustomerLookup.Server.Models;
using ThirdPrairie.Testing;

namespace CustomerLookup.Tests
{
    public class CustomerPageTests
    {
        private readonly AccountRepository _accounts = new AccountRepository(TestDatabase.Open());

        [Test]
        public void ClosedAccountShowsItsClosingDate()
        {
            var account = _accounts.ForCustomer(1).Single();
            Assert.AreEqual("Mar 7, 2014", new AccountRow(account).Closed);
        }

        [Test]
        public void OpenAccountShowsOpen()
        {
            var account = _accounts.ForCustomer(2).Single();
            Assert.AreEqual("Open", new AccountRow(account).Closed);
        }
    }
}
