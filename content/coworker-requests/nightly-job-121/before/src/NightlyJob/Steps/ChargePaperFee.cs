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
                "SELECT id, ?, 200 FROM accounts WHERE paper_statements = 1",
                month);

            _log.Write("The paper fee for " + month + " is charged.");
        }
    }
}
