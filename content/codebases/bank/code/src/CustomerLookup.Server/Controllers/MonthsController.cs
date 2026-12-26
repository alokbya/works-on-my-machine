using System;
using System.Globalization;
using CustomerLookup.Core.Months;
using CustomerLookup.Server.Models;
using ThirdPrairie.Web;

namespace CustomerLookup.Server.Controllers
{
    public class MonthsController : Controller
    {
        private readonly IMonthRepository _months;

        public MonthsController(IMonthRepository months)
        {
            _months = months;
        }

        /// <summary>One month of all customers, such as "2015-10".</summary>
        public Page Month(string month)
        {
            DateTime monthStart;
            if (!DateTime.TryParseExact(month, "yyyy-MM", CultureInfo.InvariantCulture, DateTimeStyles.None, out monthStart))
            {
                return NotFound();
            }

            return View("MonthPage", new MonthModel(monthStart, _months.Totals(monthStart)));
        }
    }
}
