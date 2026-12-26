using System;

namespace CustomerLookup.Core.Statements
{
    /// <summary>Money that came or went.</summary>
    public class Transaction
    {
        public string Description { get; set; }
        public decimal Amount { get; set; }
        public DateTime PostedAt { get; set; }
    }
}
