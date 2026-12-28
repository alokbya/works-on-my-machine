using CustomerLookup.Core.Wires;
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
            Assert.AreEqual(40m, WireFee.For(25000m));
        }

        [Test]
        public void TheWireDeskStartsAtItsLimit()
        {
            Assert.AreEqual(40m, WireFee.For(WireFee.WireDeskFrom - 0.01m));
            Assert.AreEqual(null, WireFee.For(WireFee.WireDeskFrom));
        }
    }
}
