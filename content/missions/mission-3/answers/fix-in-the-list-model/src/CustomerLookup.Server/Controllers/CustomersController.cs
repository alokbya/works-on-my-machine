using CustomerLookup.Core.Accounts;
using CustomerLookup.Core.Customers;
using CustomerLookup.Server.Models;
using ThirdPrairie.Web;

namespace CustomerLookup.Server.Controllers
{
    public class CustomersController : Controller
    {
        private readonly ICustomerRepository _customers;
        private readonly IAccountRepository _accounts;

        public CustomersController(ICustomerRepository customers, IAccountRepository accounts)
        {
            _customers = customers;
            _accounts = accounts;
        }

        /// <summary>The list of all customers, which is also the first page of the app.</summary>
        public Page Index()
        {
            return View("CustomerList", new CustomerListModel(_customers.All(), _customers.LastContacts()));
        }

        /// <summary>The page about one customer.</summary>
        public Page Details(int id)
        {
            var customer = _customers.Find(id);
            if (customer == null)
            {
                return NotFound();
            }

            return View("CustomerPage", new CustomerDetailsModel(customer, _accounts.ForCustomer(id)));
        }
    }
}
