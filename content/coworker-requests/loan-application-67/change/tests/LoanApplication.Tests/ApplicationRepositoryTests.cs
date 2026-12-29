using LoanApplication.Data;
using ThirdPrairie.Testing;

namespace LoanApplication.Tests
{
    public class ApplicationRepositoryTests
    {
        private readonly ApplicationRepository _applications = new ApplicationRepository(TestDatabase.Open());

        [Test]
        public void KeepsOnlyTheLastFourDigits()
        {
            Assert.AreEqual("4417", _applications.Find(1).AccountEnding);
        }

        [Test]
        public void KeepsAZeroAtTheStart()
        {
            Assert.AreEqual("0062", _applications.Find(2).AccountEnding);
        }
    }
}
