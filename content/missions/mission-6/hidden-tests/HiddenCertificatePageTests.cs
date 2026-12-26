using ThirdPrairie.Testing;
using ThirdPrairie.Web;

/// <summary>Opens the whole page, so that any correct fix passes, wherever it is.</summary>
public class HiddenCertificatePageTests
{
    private static readonly string Data = Site.Open("/certificates").ToJson();

    private static void Earns(int number, string rate, string interest)
    {
        var start = Data.IndexOf("\"number\":" + number);
        var row = start < 0 ? "" : Data.Substring(start, Data.IndexOf("}", start) - start);
        Assert.IsTrue(row.Contains("\"" + rate + "\"") && row.Contains("\"" + interest + "\""),
            "Certificate " + number + " does not earn " + interest + " at " + rate + ": " + row);
    }

    [Test]
    public void HalfACentGoesToTheCustomer()
    {
        Earns(2002, "0.90%", "$4.28");
        Earns(2003, "1.35%", "$9.68");
        Earns(2005, "0.55%", "$4.13");
        Earns(2008, "1.05%", "$8.93");
    }

    [Test]
    public void TheOthersStayAsTheyAre()
    {
        Earns(2001, "1.50%", "$15.00");
        Earns(2004, "1.65%", "$27.50");
        Earns(2006, "1.35%", "$16.88");
        Earns(2007, "0.85%", "$1.77");
        Earns(2009, "0.80%", "$2.67");
    }

    [Test]
    public void TheTotalIsTheSumOfItsRows()
    {
        Assert.IsTrue(Data.Contains("\"total\":\"$90.84\""), "The total is not $90.84: " + Data);
    }
}
