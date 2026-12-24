using System;
using System.Globalization;
using ThirdPrairie.Web;

/// <summary>The statement of one customer for one month, such as "2015-10".</summary>
public static class StatementPage
{
    [Route("/customers/{id}/statements/{month}")]
    public static Page Show(int id, string month)
    {
        var customer = CustomerRepository.Find(id);
        DateTime monthStart;
        var isMonth = DateTime.TryParseExact(month, "yyyy-MM", CultureInfo.InvariantCulture, DateTimeStyles.None, out monthStart);
        if (customer == null || !isMonth)
        {
            return Page.NotFound();
        }

        var monthEnd = monthStart.AddMonths(1).AddTicks(-1);
        var transactions = TransactionRepository.ForCustomer(id);

        return Page.Show("StatementPage.tsx", new
        {
            Customer = customer,
            Month = monthStart.ToString("MMMM yyyy"),
            From = monthStart.ToString("MMM d, yyyy"),
            To = monthEnd.ToString("MMM d, yyyy"),
            Total = Statement.Total(transactions, monthStart, monthEnd).ToString("C")
        });
    }
}
