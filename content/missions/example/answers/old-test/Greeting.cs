using System.Linq;
using ThirdPrairie.Data;

public static class Greeting
{
    public static string For(int customerId)
    {
        var customer = BankDatabase.Query("SELECT name FROM customers WHERE id = ?", customerId).Single();
        return "Hello, " + customer.GetString("name");
    }
}
