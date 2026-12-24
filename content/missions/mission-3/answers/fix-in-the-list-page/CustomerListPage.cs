using System.Linq;
using ThirdPrairie.Data;
using ThirdPrairie.Web;

/// <summary>The list of all customers, which is also the first page of the app.</summary>
public static class CustomerListPage
{
    [Route("/")]
    [Route("/customers")]
    public static Page Show()
    {
        var contacts = BankDatabase.Query("SELECT id, last_contacted_on FROM customers")
            .ToDictionary(row => row.GetInt32("id"), row => row.GetNullableDateTime("last_contacted_on"));
        var customers = CustomerRepository.All().Select(customer => new
        {
            customer.Id,
            customer.Name,
            customer.City,
            customer.Branch,
            customer.CustomerSince,
            Contacted = contacts[customer.Id].HasValue ? contacts[customer.Id].Value.ToString("yyyy-MM-dd") : "Never"
        });

        return Page.Show("CustomerList.tsx", new { Customers = customers });
    }
}
