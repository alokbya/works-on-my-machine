using System.Linq;
using NightlyJob.Steps;
using NightlyJob.Tests;
using ThirdPrairie.Data;
using ThirdPrairie.Testing;

namespace NightlyJob.Proof
{
    public class ProofTests
    {
        private readonly Database _database = TestDatabase.Open();
        private readonly Log _log = new Log();

        private string Fees()
        {
            return string.Join(" ", _database.Query("SELECT account_id, month, amount_cents FROM fees ORDER BY month, account_id")
                .Select(row => row.GetInt32("account_id") + "/" + row.GetString("month") + "/" + row.GetInt32("amount_cents")));
        }

        [Test]
        public void OnlyPaperStatementsCost()
        {
            new ChargePaperFee(_database, _log).Run("2015-11");
            Assert.AreEqual("1/2015-11/200 3/2015-11/200", Fees());
            Assert.AreEqual("2 accounts have the paper fee for 2015-11.", _log.Last);
        }

        [Test]
        public void TheSecondRunChangesNothingAndSaysTheSame()
        {
            var step = new ChargePaperFee(_database, _log);
            step.Run("2015-11");
            step.Run("2015-11");
            Assert.AreEqual("1/2015-11/200 3/2015-11/200", Fees());
            Assert.AreEqual("2 accounts have the paper fee for 2015-11.", _log.Last);
        }

        [Test]
        public void ARunThatStoppedInTheMiddleIsCompleted()
        {
            _database.Query("INSERT INTO fees (account_id, month, amount_cents) VALUES (3, '2015-11', 200), (1, '2015-10', 200)");
            new ChargePaperFee(_database, _log).Run("2015-11");
            Assert.AreEqual("1/2015-10/200 1/2015-11/200 3/2015-11/200", Fees());
        }

        [Test]
        public void NobodyWithPaperIsNoProblem()
        {
            _database.Query("UPDATE accounts SET paper_statements = 0");
            new ChargePaperFee(_database, _log).Run("2015-11");
            _database.Query("UPDATE accounts SET paper_statements = 1 WHERE id IN (1, 3)");
            Assert.AreEqual("0 accounts have the paper fee for 2015-11.", _log.Last);
        }

        [Test]
        public void TheDatabaseFindsAFeeWithoutReadingAllOfThem()
        {
            var plan = string.Join(" ", _database.Query("EXPLAIN QUERY PLAN SELECT 1 FROM accounts WHERE NOT EXISTS (SELECT 1 FROM fees WHERE fees.account_id = accounts.id AND fees.month = '2015-11')")
                .Select(row => row.GetString("detail")));
            Assert.IsTrue(plan.Contains("SEARCH fees"), plan);
        }

        private class Log : IJobLog
        {
            public string Last { get; private set; }

            public void Write(string line)
            {
                Last = line;
            }
        }
    }
}
