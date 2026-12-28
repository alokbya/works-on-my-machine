using Rungs;

namespace CustomerLookup.Core.Wires
{
    /// <summary>What a customer pays for sending a wire.</summary>
    public static class WireFee
    {
        private static readonly Ladder<int> PriceList = new Ladder<int>()
            .From(0, 15)
            .Above(100000, 25)
            .Above(1000000, 40)
            .Until(5000000);

        /// <summary>The fee for a wire of an amount. Both are in dollars. Null means that the wire desk decides.</summary>
        public static decimal? For(decimal amount)
        {
            int fee;
            return PriceList.TryFind(amount * 100, out fee) ? fee : (decimal?)null;
        }
    }
}
