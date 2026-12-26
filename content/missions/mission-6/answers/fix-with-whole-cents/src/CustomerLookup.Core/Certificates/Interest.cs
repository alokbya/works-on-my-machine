using System;

namespace CustomerLookup.Core.Certificates
{
    /// <summary>Calculates what certificates earn.</summary>
    public static class Interest
    {
        /// <summary>The interest of one month, in dollars and whole cents.</summary>
        public static decimal ForOneMonth(Certificate certificate)
        {
            var cents = (long)(certificate.Amount * 100) * (long)Math.Round(certificate.YearlyRate * 100);
            return (cents + 60000) / 120000 / 100m;
        }
    }
}
