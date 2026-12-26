using CustomerLookup.Core.Customers;
using CustomerLookup.Core.Statements;

namespace CustomerLookup.Server.Models
{
    /// <summary>What StatementPage.tsx receives.</summary>
    public class StatementModel
    {
        public StatementModel(Statement statement)
        {
            Customer = statement.Customer;
            Month = statement.MonthStart.ToString("MMMM yyyy");
            From = statement.MonthStart.ToString("MMM d, yyyy");
            To = statement.MonthEnd.ToString("MMM d, yyyy");
            Total = statement.Total.ToString("C");
        }

        public Customer Customer { get; }
        public string Month { get; }
        public string From { get; }
        public string To { get; }
        public string Total { get; }
    }
}
