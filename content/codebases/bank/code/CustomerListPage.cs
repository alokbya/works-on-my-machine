using ThirdPrairie.Web;

/// <summary>The list of all customers, which is also the first page of the app.</summary>
public static class CustomerListPage
{
    [Route("/")]
    [Route("/customers")]
    public static Page Show()
    {
        return Page.Show("CustomerList.tsx", new { Customers = CustomerRepository.All() });
    }
}
