using System;

namespace CustomerLookup.Core.Certificates
{
    /// <summary>Calculates what certificates earn.</summary>
    public static class Interest
    {
        /// <summary>The interest of one month, in dollars and whole cents.</summary>
        public static decimal ForOneMonth(Certificate certificate)
        {
            var interest = (double)certificate.Amount * certificate.YearlyRate / 100 / 12;
            return (decimal)Math.Round(interest, 2, MidpointRounding.AwayFromZero);
        }
    }
}
