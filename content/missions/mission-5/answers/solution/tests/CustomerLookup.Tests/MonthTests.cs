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

        [Test]
        public void ACustomerWithTransactionsOnlyInOtherMonthsHasATotalOfZero()
        {
            var september = _months.Totals(new DateTime(2015, 9, 1));
            Assert.AreEqual(0m, september.Single(customer => customer.Name == "Walter Lindqvist").Total);
        }

        [Test]
        public void EveryMonthListsEveryCustomerOnce()
        {
            var everybody = string.Join(", ", new CustomerRepository(TestDatabase.Open()).All().Select(customer => customer.Name));

            foreach (var month in new[] { 8, 9, 10, 11 })
            {
                var listed = _months.Totals(new DateTime(2015, month, 1)).Select(customer => customer.Name);
                Assert.AreEqual(everybody, string.Join(", ", listed));
            }
        }
    }
}
