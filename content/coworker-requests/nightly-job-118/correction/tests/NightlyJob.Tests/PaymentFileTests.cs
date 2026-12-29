using System;
using System.IO;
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

        [Test]
        public void StopsTheJobWhenTheShareStaysAway()
        {
            var file = new PaymentFile(new ShareThatFails(3), new NoPause());
            var stopped = false;
            try
            {
                file.Read(Day);
            }
            catch (IOException)
            {
                stopped = true;
            }

            Assert.IsTrue(stopped, "The job went on without the payments.");
        }
    }
}
