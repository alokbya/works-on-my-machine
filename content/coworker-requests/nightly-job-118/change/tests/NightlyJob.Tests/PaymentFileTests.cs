using System;
using NightlyJob.Files;
using ThirdPrairie.Testing;

namespace NightlyJob.Tests
{
    public class PaymentFileTests
    {
        private static readonly DateTime Day = new DateTime(2015, 11, 16);

        [Test]
        public void ReadsTheFileOfTheDay()
        {
            var file = new PaymentFile(new ShareThatFails(0), new NoPause());
            Assert.AreEqual("payments-2015-11-16.txt, line 1", file.Read(Day)[0]);
        }

        [Test]
        public void TriesAgainWhenTheShareIsAway()
        {
            var file = new PaymentFile(new ShareThatFails(2), new NoPause());
            Assert.AreEqual(1, file.Read(Day).Count);
        }
    }
}
