using System.Linq;
using ThirdPrairie.Testing;

public class CustomerPageTests
{
    [Test]
    public void ClosedAccountShowsItsClosingDate()
    {
        var account = AccountRepository.ForCustomer(1).Single();
        Assert.AreEqual("Mar 7, 2014", CustomerPage.ClosingDate(account));
    }

    [Test]
    public void OpenAccountShowsOpen()
    {
        var account = AccountRepository.ForCustomer(2).Single();
        Assert.AreEqual("Open", CustomerPage.ClosingDate(account));
    }
}
