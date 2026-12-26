using CustomerLookup.Data;
using ThirdPrairie.Testing;

namespace CustomerLookup.Tests
{
    public class CustomerRepositoryTests
    {
        private readonly CustomerRepository _customers = new CustomerRepository(TestDatabase.Open());

        [Test]
        public void FindsACustomerByNumber()
        {
            Assert.AreEqual("Ruth Adeyemi", _customers.Find(1).Name);
        }

        [Test]
        public void ReturnsNullForANumberThatNobodyHas()
        {
            Assert.AreEqual(null, _customers.Find(99));
        }
    }
}
