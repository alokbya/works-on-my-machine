using ThirdPrairie.Testing;
using ThirdPrairie.Web;

/// <summary>Opens whole pages, so that any correct fix passes, wherever it is.</summary>
public class HiddenCustomerPageTests
{
    private static string DataOf(int customer)
    {
        return Site.Open("/customers/" + customer).ToJson();
    }

    private static void Shows(int customer, string text)
    {
        var data = DataOf(customer);
        Assert.IsTrue(data.Contains("\"" + text + "\""), "The page of customer " + customer + " does not show \"" + text + "\": " + data);
    }

    [Test]
    public void OpenAccountsSayOpen()
    {
        foreach (var customer in new[] { 2, 3, 6, 9, 11 })
        {
            Shows(customer, "Open");
        }
    }

    [Test]
    public void ClosedAccountsShowTheirClosingDate()
    {
        Shows(1, "Mar 7, 2014");
        Shows(3, "Jan 4, 2013");
        Shows(5, "Nov 26, 2014");
        Shows(5, "Nov 28, 2014");
        Shows(11, "Aug 17, 2015");
    }

    [Test]
    public void ClosedAccountsDoNotSayOpen()
    {
        foreach (var customer in new[] { 1, 4, 5, 7, 8, 10, 12 })
        {
            Assert.IsTrue(!DataOf(customer).Contains("\"Open\""), "Every account of customer " + customer + " is closed, but the page says \"Open\".");
        }
    }
}
