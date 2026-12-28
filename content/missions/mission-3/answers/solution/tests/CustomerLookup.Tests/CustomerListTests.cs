using System.Linq;
using CustomerLookup.Data;
using CustomerLookup.Server.Models;
using ThirdPrairie.Testing;

namespace CustomerLookup.Tests
{
    public class CustomerListTests
    {
        private readonly CustomerListModel _list =
            new CustomerListModel(new CustomerRepository(TestDatabase.Open()).All());

        [Test]
        public void ShowsTheDayOfTheLastContactWithoutTheTime()
        {
            Assert.AreEqual("2015-10-28", LastContactedOf("Walter Lindqvist"));
        }

        [Test]
        public void SaysNeverWhenNobodyHasContactedTheCustomer()
        {
            Assert.AreEqual("Never", LastContactedOf("Harold Nyberg"));
        }

        private string LastContactedOf(string name)
        {
            return _list.Customers.Single(customer => customer.Name == name).LastContacted;
        }
    }
}
