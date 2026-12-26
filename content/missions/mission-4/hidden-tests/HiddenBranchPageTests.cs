using ThirdPrairie.Testing;
using ThirdPrairie.Web;

/// <summary>Opens the whole page, so that any correct fix passes, wherever it is.</summary>
public class HiddenBranchPageTests
{
    private static void Row(string branch, int customers, string share)
    {
        var data = Site.Open("/branches").ToJson();
        var row = "\"name\":\"" + branch + "\",\"customers\":" + customers + ",\"share\":\"" + share + "\"";
        Assert.IsTrue(data.Contains(row), branch + " does not have " + share + " of all customers: " + data);
    }

    [Test]
    public void MainStreet()
    {
        Row("Main Street", 5, "42%");
    }

    [Test]
    public void GrainExchange()
    {
        Row("Grain Exchange", 4, "33%");
    }

    [Test]
    public void DepotRoad()
    {
        Row("Depot Road", 3, "25%");
    }
}
