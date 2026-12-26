using CustomerLookup.Core.Certificates;
using ThirdPrairie.Testing;

namespace CustomerLookup.Tests
{
    public class InterestTests
    {
        [Test]
        public void EveryMonthPaysATwelfthOfTheYearlyInterest()
        {
            var certificate = new Certificate { Amount = 12000m, YearlyRate = 1.5m };
            Assert.AreEqual(15.00m, Interest.ForOneMonth(certificate));
        }
    }
}
