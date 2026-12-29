using System;
using NightlyJob.Files;

namespace NightlyJob.Steps
{
    /// <summary>Takes the payments of a day from their file into the ledger.</summary>
    public class PostPayments
    {
        private readonly PaymentFile _file;
        private readonly ILedger _ledger;
        private readonly IJobLog _log;

        public PostPayments(PaymentFile file, ILedger ledger, IJobLog log)
        {
            _file = file;
            _ledger = ledger;
            _log = log;
        }

        public void Run(DateTime day)
        {
            var payments = _file.Read(day);

            // Posts them all and marks the day as done, or does neither.
            _ledger.Finish(day, payments);
            _log.Write(payments.Count + " payments are in the ledger.");
        }
    }
}
