using CustomerLookup.Core.Branches;
using CustomerLookup.Core.Statements;
using CustomerLookup.Data;
using CustomerLookup.Server.Controllers;
using ThirdPrairie.Data;
using ThirdPrairie.Web;

namespace CustomerLookup.Server.Infrastructure
{
    /// <summary>Makes a new controller for every request, and hands it what it needs.</summary>
    public class ControllerFactory : IControllerFactory
    {
        private readonly Database _database;

        public ControllerFactory(Database database)
        {
            _database = database;
        }

        public Controller Create(string controllerName)
        {
            var customers = new CustomerRepository(_database);

            switch (controllerName)
            {
                case "Customers":
                    return new CustomersController(customers, new AccountRepository(_database));
                case "Statements":
                    return new StatementsController(new StatementService(customers, new TransactionRepository(_database)));
                case "Branches":
                    return new BranchesController(new BranchReport(customers));
                case "Months":
                    return new MonthsController(new MonthRepository(_database));
                case "Certificates":
                    return new CertificatesController(new CertificateRepository(_database));
                case "Wires":
                    return new WiresController();
                default:
                    return null;
            }
        }
    }
}
