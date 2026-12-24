using System.Linq;
using ThirdPrairie.Web;

/// <summary>The page about one customer.</summary>
public static class CustomerPage
{
    [Route("/customers/{id}")]
    public static Page Show(int id)
    {
        var customer = CustomerRepository.Find(id);
        if (customer == null)
        {
            return Page.NotFound();
        }

        var accounts = AccountRepository.ForCustomer(id).Select(account => new
        {
            Number = account.Id,
            account.Nickname,
            Opened = account.OpenedOn.ToString("MMM d, yyyy"),
            Closed = ClosingDate(account)
        });

        return Page.Show("CustomerPage.tsx", new { Customer = customer, Accounts = accounts });
    }

    /// <summary>What the "Closed" column says about an account.</summary>
    public static string ClosingDate(Account account)
    {
        if (account.ClosedOn == null) return "Open";
        return string.Format(System.Globalization.CultureInfo.GetCultureInfo("en-US"), "{0:MMM d, yyyy}", account.ClosedOn);
    }
}
