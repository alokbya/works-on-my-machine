using System.Collections.Generic;
using System.Linq;
using CustomerLookup.Core.Accounts;
using ThirdPrairie.Data;

namespace CustomerLookup.Data
{
    /// <summary>Reads accounts from the database. Until last week, all of them came from the archive.</summary>
    public class AccountRepository : IAccountRepository
    {
        private readonly Database _database;

        public AccountRepository(Database database)
        {
            _database = database;
        }

        public IList<Account> ForCustomer(int customerId)
        {
            return _database
                .Query("SELECT id, nickname, opened_on, closed_on FROM accounts WHERE customer_id = ? ORDER BY id", customerId)
                .Select(row => new Account
                {
                    Id = row.GetInt32("id"),
                    Nickname = row.GetString("nickname"),
                    OpenedOn = row.GetDateTime("opened_on"),
                    ClosedOn = row.GetNullableDateTime("closed_on")
                })
                .ToList();
        }
    }
}
