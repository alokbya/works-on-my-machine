using Rungs;

namespace CustomerLookup.Core.Wires
{
    /// <summary>What a customer pays for sending a wire.</summary>
    public static class WireFee
    {
        private static readonly Ladder<decimal?> PriceList = new Ladder<decimal?>()
            .UpTo(1000m, 15m)
            .UpTo(10000m, 25m)
            .UpTo(50000m, 40m)
            .Otherwise(null);

        /// <summary>The fee for a wire of an amount. Both are in dollars. Null means that the wire desk decides.</summary>
        public static decimal? For(decimal amount)
        {
            return PriceList.Find(amount);
        }
    }
}
