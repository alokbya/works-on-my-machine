using System.Collections.Generic;
using System.Linq;
using CustomerLookup.Core.Certificates;
using ThirdPrairie.Data;

namespace CustomerLookup.Data
{
    /// <summary>Reads certificates from the database.</summary>
    public class CertificateRepository : ICertificateRepository
    {
        private const string AllCertificates = @"
            SELECT certificates.id, customers.name, amount_cents, yearly_rate
            FROM certificates
            JOIN customers ON customers.id = certificates.customer_id
            ORDER BY certificates.id";

        private readonly Database _database;

        public CertificateRepository(Database database)
        {
            _database = database;
        }

        public IList<Certificate> All()
        {
            return _database
                .Query(AllCertificates)
                .Select(row => new Certificate
                {
                    Id = row.GetInt32("id"),
                    Customer = row.GetString("name"),
                    Amount = row.GetMoney("amount_cents"),
                    YearlyRate = row.GetDecimal("yearly_rate")
                })
                .ToList();
        }
    }
}
