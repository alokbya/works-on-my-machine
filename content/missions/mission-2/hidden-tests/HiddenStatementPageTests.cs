using ThirdPrairie.Testing;
using ThirdPrairie.Web;

/// <summary>Opens whole statements, so that any correct fix passes, wherever it is.</summary>
public class HiddenStatementPageTests
{
    private static void Totals(int customer, string month, string total)
    {
        var data = Site.Open("/customers/" + customer + "/statements/" + month).ToJson();
        Assert.IsTrue(data.Contains(total), "The statement of customer " + customer + " for " + month + " does not show " + total + ": " + data);
    }

    [Test]
    public void OctoberIsWhatTheBranchCalculated()
    {
        Totals(3, "2015-10", "$1,052.26");
    }

    [Test]
    public void OtherCustomersAreRightToo()
    {
        Totals(2, "2015-10", "$1,788.10");
        Totals(6, "2015-10", "$912.51");
        Totals(9, "2015-10", "$0.82");
        Totals(11, "2015-10", "$841.50");
    }

    [Test]
    public void TheMonthsAroundOctoberAreRightToo()
    {
        // The interest of September 30 at 11:50 pm, and not the deposit of October 1 at midnight.
        Totals(3, "2015-09", "$1.25");
        // The rent of November 1 at midnight, and one coffee.
        Totals(3, "2015-11", "$504.50");
    }
}
