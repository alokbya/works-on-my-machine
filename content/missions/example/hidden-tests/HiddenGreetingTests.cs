using ThirdPrairie.Testing;

public class HiddenGreetingTests
{
    [Test]
    public void GreetingHasAComma()
    {
        Assert.AreEqual("Hello, Walter Lindqvist", Greeting.For(2));
    }
}
