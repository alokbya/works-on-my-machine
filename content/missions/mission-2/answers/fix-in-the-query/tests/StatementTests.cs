using System;
using ThirdPrairie.Testing;

public class StatementTests
{
    [Test]
    public void OctoberTotalMatchesTheStatement()
    {
        var transactions = TransactionRepository.ForMonth(3, new DateTime(2015, 10, 1));
        var total = Statement.Total(transactions);
        Assert.AreEqual(1052.26m, total);
    }
}
