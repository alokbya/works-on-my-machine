using System;
using System.Collections.Generic;
using System.IO;
using NightlyJob.Files;
using NightlyJob.Steps;
using NightlyJob.Tests;
using ThirdPrairie.Testing;

namespace NightlyJob.Proof
{
    public class ProofTests
    {
        private static readonly DateTime Day = new DateTime(2015, 11, 16);

        [Test]
        public void ADayWithoutItsFileIsNotDone()
        {
            var ledger = new Ledger();
            try
            {
                new PostPayments(new PaymentFile(new ShareThatFails(3), new NoPause()), ledger, new Log()).Run(Day);
            }
            catch (IOException)
            {
            }

            Assert.AreEqual(0, ledger.DaysDone);
        }

        [Test]
        public void TwoFailuresAreNoProblem()
        {
            var ledger = new Ledger();
            new PostPayments(new PaymentFile(new ShareThatFails(2), new NoPause()), ledger, new Log()).Run(Day);
            Assert.AreEqual(1, ledger.DaysDone);
        }

        private class Ledger : ILedger
        {
            public int DaysDone { get; private set; }

            public void Finish(DateTime day, IList<string> payments)
            {
                DaysDone++;
            }
        }

        private class Log : IJobLog
        {
            public void Write(string line)
            {
            }
        }
    }
}
