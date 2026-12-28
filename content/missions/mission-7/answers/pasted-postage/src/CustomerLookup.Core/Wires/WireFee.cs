using Rungs;

namespace CustomerLookup.Core.Wires
{
    /// <summary>What a customer pays for sending a wire.</summary>
    public static class WireFee
    {
        private static readonly Ladder<decimal> Postage = new Ladder<decimal>()
            .From(0m, 4.50m)
            .Above(2m, 7m)
            .Above(10m, 12m)
            .Until(30m);

        /// <summary>The fee for a wire of an amount. Both are in dollars.</summary>
        public static decimal? For(decimal amount)
        {
            decimal price;
            return Postage.TryFind(weight, out price) ? price : (decimal?)null;
        }
    }
}
