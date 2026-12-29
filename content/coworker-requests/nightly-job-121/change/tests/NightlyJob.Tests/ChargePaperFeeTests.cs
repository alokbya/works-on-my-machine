using NightlyJob.Steps;
using ThirdPrairie.Data;
using ThirdPrairie.Testing;

namespace NightlyJob.Tests
{
    public class ChargePaperFeeTests
    {
        private readonly Database _database = TestDatabase.Open();

        [Test]
        public void SecondRunChargesNobodyAgain()
        {
            var step = new ChargePaperFee(_database, new NoLog());
            step.Run("2015-11");
            step.Run("2015-11");

            Assert.AreEqual(2, _database.Query("SELECT account_id FROM fees WHERE month = ?", "2015-11").Count);
        }

        [Test]
        public void EveryMonthHasItsOwnFee()
        {
            var step = new ChargePaperFee(_database, new NoLog());
            step.Run("2015-11");
            step.Run("2015-12");

            Assert.AreEqual(2, _database.Query("SELECT account_id FROM fees WHERE month = ?", "2015-12").Count);
        }
    }
}
