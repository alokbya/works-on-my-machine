using System;
using CustomerLookup.Core.Customers;

namespace CustomerLookup.Core.Statements
{
    /// <summary>Makes the monthly statements.</summary>
    public class StatementService
    {
        private readonly ICustomerRepository _customers;
        private readonly ITransactionRepository _transactions;

        public StatementService(ICustomerRepository customers, ITransactionRepository transactions)
        {
            _customers = customers;
            _transactions = transactions;
        }

        /// <summary>The statement for the month that begins on a day. Returns null if there is no such customer.</summary>
        public Statement ForMonth(int customerId, DateTime monthStart)
        {
            var customer = _customers.Find(customerId);
            if (customer == null)
            {
                return null;
            }

            var monthEnd = monthStart.AddMonths(1).AddTicks(-1);
            var transactions = _transactions.ForCustomer(customerId);

            return new Statement
            {
                Customer = customer,
                MonthStart = monthStart,
                MonthEnd = monthEnd,
                Total = Statement.TotalOf(transactions, monthStart, monthEnd)
            };
        }
    }
}
