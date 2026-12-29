using ThirdPrairie.Data;

namespace NightlyJob.Steps
{
    /// <summary>Charges two dollars a month to everybody who still gets statements on paper.</summary>
    public class ChargePaperFee
    {
        private readonly Database _database;
        private readonly IJobLog _log;

        public ChargePaperFee(Database database, IJobLog log)
        {
            _database = database;
            _log = log;
        }

        /// <param name="month">Such as "2015-11".</param>
        public void Run(string month)
        {
            _database.Query(
                "INSERT INTO fees (account_id, month, amount_cents) " +
                "SELECT id, ?, 200 FROM accounts WHERE paper_statements = 1 " +
                "AND NOT EXISTS (SELECT 1 FROM fees WHERE fees.account_id = accounts.id AND fees.month = ?)",
                month, month);

            var charged = _database.Query("SELECT COUNT(*) AS number FROM fees WHERE month = ?", month)[0].GetInt32("number");
            _log.Write(charged + " accounts have the paper fee for " + month + ".");
        }
    }
}
