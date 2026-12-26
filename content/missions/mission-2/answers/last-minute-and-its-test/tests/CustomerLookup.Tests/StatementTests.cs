using System;
using CustomerLookup.Core.Statements;
using CustomerLookup.Data;
using ThirdPrairie.Testing;

namespace CustomerLookup.Tests
{
    public class StatementTests
    {
        [Test]
        public void OctoberTotalMatchesTheStatement()
        {
            var database = TestDatabase.Open();
            var service = new StatementService(new CustomerRepository(database), new TransactionRepository(database));

            var statement = service.ForMonth(3, new DateTime(2015, 10, 1));

            Assert.AreEqual(1072.25m, statement.Total);
        }
    }
}
