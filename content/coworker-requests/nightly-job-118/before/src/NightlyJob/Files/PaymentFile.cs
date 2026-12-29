using System;
using System.Collections.Generic;

namespace NightlyJob.Files
{
    /// <summary>The payments that the card processor leaves on the file share every evening.</summary>
    public class PaymentFile
    {
        private readonly IFileShare _share;

        public PaymentFile(IFileShare share)
        {
            _share = share;
        }

        /// <summary>One line for each payment of the day.</summary>
        public IList<string> Read(DateTime day)
        {
            return _share.ReadLines("payments-" + day.ToString("yyyy-MM-dd") + ".txt");
        }
    }
}
