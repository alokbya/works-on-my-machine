using System.Linq;
using LoanApplication.Core.Applications;
using ThirdPrairie.Data;

namespace LoanApplication.Data
{
    /// <summary>Reads loan applications from the database.</summary>
    public class ApplicationRepository : IApplicationRepository
    {
        private readonly Database _database;

        public ApplicationRepository(Database database)
        {
            _database = database;
        }

        public Application Find(int id)
        {
            return _database
                .Query("SELECT id, applicant, purpose, account_number FROM applications WHERE id = ?", id)
                .Select(Read)
                .SingleOrDefault();
        }

        private static Application Read(Row row)
        {
            return new Application
            {
                Id = row.GetInt32("id"),
                Applicant = row.GetString("applicant"),
                Purpose = row.GetString("purpose"),
                AccountNumber = row.GetString("account_number")
            };
        }
    }
}
