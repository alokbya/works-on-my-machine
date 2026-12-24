using ThirdPrairie.Testing;

public class GreetingTests
{
    [Test]
    public void GreetsACustomerByName()
    {
        Assert.AreEqual("Hello, Ruth Adeyemi", Greeting.For(1));
    }
}
