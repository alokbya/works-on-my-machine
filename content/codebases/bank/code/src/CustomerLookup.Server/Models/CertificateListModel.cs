using System.Collections.Generic;
using System.Linq;
using CustomerLookup.Core.Certificates;

namespace CustomerLookup.Server.Models
{
    /// <summary>What CertificateList.tsx receives.</summary>
    public class CertificateListModel
    {
        public CertificateListModel(IList<Certificate> certificates)
        {
            Certificates = certificates.Select(certificate => new CertificateRow(certificate)).ToList();
            Total = certificates.Sum(certificate => Interest.ForOneMonth(certificate)).ToString("C");
        }

        public IList<CertificateRow> Certificates { get; }
        public string Total { get; }
    }

    /// <summary>One row in the table of certificates, as the page shows it.</summary>
    public class CertificateRow
    {
        public CertificateRow(Certificate certificate)
        {
            Number = certificate.Id;
            Customer = certificate.Customer;
            Amount = certificate.Amount.ToString("C");
            Rate = certificate.YearlyRate.ToString("0.00") + "%";
            Interest = Core.Certificates.Interest.ForOneMonth(certificate).ToString("C");
        }

        public int Number { get; }
        public string Customer { get; }
        public string Amount { get; }
        public string Rate { get; }
        public string Interest { get; }
    }
}
