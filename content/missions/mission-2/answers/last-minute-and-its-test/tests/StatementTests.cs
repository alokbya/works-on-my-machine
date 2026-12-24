using System;
using ThirdPrairie.Testing;

public class StatementTests
{
    [Test]
    public void OctoberTotalMatchesTheStatement()
    {
        var transactions = TransactionRepository.ForCustomer(3);
        var total = Statement.Total(transactions, new DateTime(2015, 10, 1), new DateTime(2015, 10, 31));
        Assert.AreEqual(1072.25m, total);
    }
}
