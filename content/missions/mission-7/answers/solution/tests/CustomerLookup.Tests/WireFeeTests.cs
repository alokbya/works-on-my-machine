using CustomerLookup.Core.Wires;
using CustomerLookup.Server.Models;
using ThirdPrairie.Testing;

namespace CustomerLookup.Tests
{
    public class WireFeeTests
    {
        [Test]
        public void UpToOneThousandDollarsItIsFifteen()
        {
            Assert.AreEqual(15m, WireFee.For(250m));
            Assert.AreEqual(15m, WireFee.For(1000m));
        }

        [Test]
        public void UpToTenThousandDollarsItIsTwentyFive()
        {
            Assert.AreEqual(25m, WireFee.For(1000.01m));
            Assert.AreEqual(25m, WireFee.For(10000m));
        }

        [Test]
        public void AboveTenThousandDollarsItIsForty()
        {
            Assert.AreEqual(40m, WireFee.For(10000.01m));
            Assert.AreEqual(40m, WireFee.For(49999.99m));
        }

        [Test]
        public void FromFiftyThousandDollarsTheWireDeskDecides()
        {
            Assert.AreEqual(null, WireFee.For(50000m));
            Assert.AreEqual(null, WireFee.For(75000m));
        }

        [Test]
        public void ThePageSendsPeopleToTheWireDesk()
        {
            Assert.AreEqual("$40.00", new WireModel(49999.99m).Fee);
            Assert.AreEqual("Ask the wire desk", new WireModel(50000m).Fee);
        }
    }
}
