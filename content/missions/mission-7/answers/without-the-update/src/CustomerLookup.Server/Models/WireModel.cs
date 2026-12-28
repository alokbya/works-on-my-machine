using CustomerLookup.Core.Wires;

namespace CustomerLookup.Server.Models
{
    /// <summary>What WirePage.tsx receives.</summary>
    public class WireModel
    {
        public WireModel(decimal amount)
        {
            Amount = amount.ToString("C");
            Fee = amount < 50000m ? WireFee.For(amount).ToString("C") : "Ask the wire desk";
        }

        public string Amount { get; }
        public string Fee { get; }
    }
}
