using System.Collections.Generic;
using System.Linq;
using CustomerLookup.Core.Statements;
using ThirdPrairie.Data;

namespace CustomerLookup.Data
{
    /// <summary>Reads transactions from the database.</summary>
    public class TransactionRepository : ITransactionRepository
    {
        private readonly Database _database;

        public TransactionRepository(Database database)
        {
            _database = database;
        }

        public IList<Transaction> ForCustomer(int customerId)
        {
            return _database
                .Query("SELECT description, amount_cents, posted_at FROM transactions WHERE customer_id = ? ORDER BY posted_at", customerId)
                .Select(row => new Transaction
                {
                    Description = row.GetString("description"),
                    Amount = row.GetMoney("amount_cents"),
                    PostedAt = row.GetDateTime("posted_at")
                })
                .ToList();
        }
    }
}
