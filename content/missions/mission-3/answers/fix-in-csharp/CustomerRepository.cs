using System.Collections.Generic;
using System.Linq;
using ThirdPrairie.Data;

public class Customer
{
    public int Id { get; set; }
    public string Name { get; set; }
    public string City { get; set; }
    public string Branch { get; set; }
    public string Phone { get; set; }
    public int CustomerSince { get; set; }
    public string LastContacted { get; set; }
}

/// <summary>Reads customers from the database.</summary>
public static class CustomerRepository
{
    private const string Select = "SELECT id, name, city, branch, phone, customer_since, last_contacted_on FROM customers";

    public static List<Customer> All()
    {
        return BankDatabase.Query(Select + " ORDER BY name").Select(Read).ToList();
    }

    /// <summary>Returns null if there is no such customer.</summary>
    public static Customer Find(int id)
    {
        return BankDatabase.Query(Select + " WHERE id = ?", id).Select(Read).SingleOrDefault();
    }

    private static Customer Read(Row row)
    {
        return new Customer
        {
            Id = row.GetInt32("id"),
            Name = row.GetString("name"),
            City = row.GetString("city"),
            Branch = row.GetString("branch"),
            Phone = row.GetString("phone"),
            CustomerSince = row.GetDateTime("customer_since").Year,
            LastContacted = row.GetNullableDateTime("last_contacted_on")?.ToString("yyyy-MM-dd") ?? "Never"
        };
    }
}
