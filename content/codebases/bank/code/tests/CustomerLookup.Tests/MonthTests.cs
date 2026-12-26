using System;
using System.Linq;
using CustomerLookup.Data;
using ThirdPrairie.Testing;

namespace CustomerLookup.Tests
{
    public class MonthTests
    {
        private readonly MonthRepository _months = new MonthRepository(TestDatabase.Open());

        [Test]
        public void AddsUpTheTransactionsOfOneCustomer()
        {
            var october = _months.Totals(new DateTime(2015, 10, 1));
            Assert.AreEqual(912.51m, october.Single(customer => customer.Name == "Thomas Vance").Total);
        }
    }
}
