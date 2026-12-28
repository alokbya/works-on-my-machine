using CustomerLookup.Core.Wires;
using Rungs;

namespace CustomerLookup.Server.Models
{
    /// <summary>What WirePage.tsx receives.</summary>
    public class WireModel
    {
        public WireModel(decimal amount)
        {
            Amount = amount.ToString("C");
            Fee = DescribeFee(amount);
        }

        private static string DescribeFee(decimal amount)
        {
            try
            {
                return WireFee.For(amount).ToString("C");
            }
            catch (OffTheLadderException)
            {
                return "Ask the wire desk";
            }
        }

        public string Amount { get; }
        public string Fee { get; }
    }
}
