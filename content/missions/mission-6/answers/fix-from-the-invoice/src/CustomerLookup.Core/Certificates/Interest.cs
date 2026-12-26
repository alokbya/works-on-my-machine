using System;

namespace CustomerLookup.Core.Certificates
{
    /// <summary>Calculates what certificates earn.</summary>
    public static class Interest
    {
        /// <summary>The interest of one month, in dollars and whole cents.</summary>
        public static decimal ForOneMonth(Certificate certificate)
        {
            decimal interest = certificate.Amount * Convert.ToDecimal(certificate.YearlyRate) / 100 / 12;
            return Math.Round(interest, 2, MidpointRounding.AwayFromZero);
        }
    }
}
