namespace CustomerLookup.Core.Months
{
    /// <summary>What the transactions of one customer add up to in one month.</summary>
    public class MonthTotal
    {
        public int CustomerId { get; set; }
        public string Name { get; set; }
        public decimal Total { get; set; }
    }
}
