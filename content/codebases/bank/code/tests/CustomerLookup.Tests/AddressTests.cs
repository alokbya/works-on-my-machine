using ThirdPrairie.Testing;
using ThirdPrairie.Web;

namespace CustomerLookup.Tests
{
    /// <summary>Starts the server, and asks it for addresses that people mistype.</summary>
    public class AddressTests
    {
        [Test]
        public void AnUnknownCustomerIsNotFound()
        {
            Assert.AreEqual(null, Site.Open("/customers/99").View);
        }

        [Test]
        public void AMonthThatIsNotAMonthIsNotFound()
        {
            Assert.AreEqual(null, Site.Open("/customers/1/statements/october").View);
        }
    }
}
