using CustomerLookup.Core.Certificates;
using CustomerLookup.Data;
using CustomerLookup.Server.Models;
using ThirdPrairie.Testing;

namespace CustomerLookup.Tests
{
    public class InterestTests
    {
        [Test]
        public void EveryMonthPaysATwelfthOfTheYearlyInterest()
        {
            Assert.AreEqual(15.00m, InterestOf(12000m, 1.5m));
        }

        [Test]
        public void HalfACentGoesToTheCustomer()
        {
            Assert.AreEqual(4.13m, InterestOf(9000m, 0.55m)); // 4.125
            Assert.AreEqual(4.28m, InterestOf(5700m, 0.9m)); // 4.275
        }

        [Test]
        public void LessThanHalfACentIsDropped()
        {
            Assert.AreEqual(1.77m, InterestOf(2500m, 0.85m)); // 1.7708...
        }

        [Test]
        public void TheTotalIsWhatAccountingSays()
        {
            var certificates = new CertificateRepository(TestDatabase.Open()).All();
            Assert.AreEqual("$90.84", new CertificateListModel(certificates).Total);
        }

        private static decimal InterestOf(decimal amount, decimal yearlyRate)
        {
            return Interest.ForOneMonth(new Certificate { Amount = amount, YearlyRate = yearlyRate });
        }
    }
}
