using System;
using System.Collections.Generic;
using System.IO;

namespace NightlyJob.Files
{
    /// <summary>The payments that the card processor leaves on the file share every evening.</summary>
    public class PaymentFile
    {
        private const int Attempts = 3;

        private readonly IFileShare _share;
        private readonly IPause _pause;

        public PaymentFile(IFileShare share, IPause pause)
        {
            _share = share;
            _pause = pause;
        }

        /// <summary>One line for each payment of the day. When every attempt fails, the last exception stops the job.</summary>
        public IList<string> Read(DateTime day)
        {
            var name = "payments-" + day.ToString("yyyy-MM-dd") + ".txt";

            for (var attempt = 1; ; attempt++)
            {
                try
                {
                    return _share.ReadLines(name);
                }
                catch (IOException) when (attempt < Attempts)
                {
                    _pause.OneMinute();
                }
            }
        }
    }
}
