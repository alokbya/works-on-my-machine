using System.Linq;
using LoanApplication.Data;
using LoanApplication.Server.Models;
using LoanApplication.Tests;
using ThirdPrairie.Testing;

namespace LoanApplication.Proof
{
    public class ProofTests
    {
        [Test]
        public void NothingInThePagesDataHasTheWholeNumber()
        {
            var model = new ApplicationModel(new ApplicationRepository(TestDatabase.Open()).Find(1));
            var values = model.GetType().GetProperties().Select(property => (string)property.GetValue(model)).ToList();
            Assert.AreEqual("Edith Marlowe|A tractor|4417", string.Join("|", values));
        }

        [Test]
        public void AShortNumberIsNoProblem()
        {
            Assert.AreEqual("7", TestDatabase.Open().Query("SELECT substr(?, -4) AS ending", "7")[0].GetString("ending"));
        }
    }
}
