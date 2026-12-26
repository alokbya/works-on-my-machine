using System;
using ThirdPrairie.Testing;
using ThirdPrairie.Web;

/// <summary>Opens whole pages, so that any correct fix passes, wherever it is.</summary>
public class HiddenMonthPageTests
{
    private static string DataOf(string month)
    {
        return Site.Open("/months/" + month).ToJson();
    }

    private static void Shows(string month, string name, string total)
    {
        var data = DataOf(month);
        Assert.IsTrue(data.Contains("\"name\":\"" + name + "\",\"total\":\"" + total + "\""),
            name + " is not on the page of " + month + " with " + total + ": " + data);
    }

    [Test]
    public void CustomersWithoutTransactionsHaveZero()
    {
        Shows("2015-10", "Ruth Adeyemi", "$0.00");
        Shows("2015-10", "Harold Nyberg", "$0.00");
        Shows("2015-10", "Denise Okafor", "$0.00");
        Shows("2015-09", "Walter Lindqvist", "$0.00");
    }

    [Test]
    public void CustomersWithTransactionsKeepTheirTotals()
    {
        Shows("2015-10", "Walter Lindqvist", "$1,788.10");
        Shows("2015-10", "Priscilla Boone", "$1,052.26");
        Shows("2015-10", "Thomas Vance", "$912.51");
        Shows("2015-09", "Ruth Adeyemi", "$45.00");
    }

    [Test]
    public void EveryCustomerIsThereOnce()
    {
        foreach (var month in new[] { "2015-10", "2015-09", "2015-11", "2015-08" })
        {
            var count = DataOf(month).Split(new[] { "\"name\":" }, StringSplitOptions.None).Length - 1;
            Assert.IsTrue(count == 12, "The page of " + month + " lists " + count + " customers and not 12.");
        }
    }
}
