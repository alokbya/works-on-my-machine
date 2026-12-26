namespace CustomerLookup.Core.Certificates
{
    /// <summary>A certificate of deposit: money that stays at the bank, and earns interest every month.</summary>
    public class Certificate
    {
        public int Id { get; set; }

        /// <summary>The name of the customer.</summary>
        public string Customer { get; set; }

        public decimal Amount { get; set; }

        /// <summary>In percent, such as 1.25.</summary>
        public decimal YearlyRate { get; set; }
    }
}
