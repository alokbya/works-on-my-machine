using Rungs;

namespace CustomerLookup.Core.Wires
{
    /// <summary>What a customer pays for sending a wire.</summary>
    public static class WireFee
    {
        /// <summary>The smallest wire without a fixed fee.</summary>
        public const decimal WireDeskFrom = 50000m;

        private static readonly Ladder<decimal> PriceList = new Ladder<decimal>()
            .From(0m, 15m)
            .Above(1000m, 25m)
            .Above(10000m, 40m)
            .Until(WireDeskFrom);

        /// <summary>The fee for a wire of an amount. Both are in dollars. Null means that the wire desk decides.</summary>
        public static decimal? For(decimal amount)
        {
            decimal fee;
            return PriceList.TryFind(amount, out fee) ? fee : (decimal?)null;
        }
    }
}
