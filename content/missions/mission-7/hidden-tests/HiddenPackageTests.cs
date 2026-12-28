using Rungs;
using ThirdPrairie.Testing;

/// <summary>The fees are checked on the pages, wherever they come from. This is the part that no page shows.</summary>
public class HiddenPackageTests
{
    [Test]
    public void RungsIsAtVersionTwo()
    {
        Assert.AreEqual(2, typeof(Ladder<decimal>).Assembly.GetName().Version.Major);
    }
}
