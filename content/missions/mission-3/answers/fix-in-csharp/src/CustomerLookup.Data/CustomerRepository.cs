using System.Collections.Generic;
using System.Linq;
using CustomerLookup.Core.Customers;
using ThirdPrairie.Data;

namespace CustomerLookup.Data
{
    /// <summary>Reads customers from the database.</summary>
    public class CustomerRepository : ICustomerRepository
    {
        private const string Select = "SELECT id, name, city, branch, phone, customer_since, last_contacted_on FROM customers";

        private readonly Database _database;

        public CustomerRepository(Database database)
        {
            _database = database;
        }

        public IList<Customer> All()
        {
            return _database.Query(Select + " ORDER BY name").Select(Read).ToList();
        }

        public Customer Find(int id)
        {
            return _database.Query(Select + " WHERE id = ?", id).Select(Read).SingleOrDefault();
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
}
