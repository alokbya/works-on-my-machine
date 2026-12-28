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

            Assert.AreEqual(1052.26m, statement.Total);
        }

        [Test]
        public void AMonthEndsWhenTheNextOneBegins()
        {
            var transactions = new[]
            {
                new Transaction { Amount = 1m, PostedAt = new DateTime(2015, 9, 30, 23, 59, 59) },
                new Transaction { Amount = 20m, PostedAt = new DateTime(2015, 10, 1) },
                new Transaction { Amount = 300m, PostedAt = new DateTime(2015, 10, 31, 23, 59, 59) },
                new Transaction { Amount = 4000m, PostedAt = new DateTime(2015, 11, 1) }
            };

            var total = Statement.TotalOf(transactions, new DateTime(2015, 10, 1), new DateTime(2015, 10, 31));

            Assert.AreEqual(320m, total);
        }
    }
}
