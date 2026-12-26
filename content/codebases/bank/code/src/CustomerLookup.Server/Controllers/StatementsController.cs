using System;
using System.Globalization;
using CustomerLookup.Core.Statements;
using CustomerLookup.Server.Models;
using ThirdPrairie.Web;

namespace CustomerLookup.Server.Controllers
{
    public class StatementsController : Controller
    {
        private readonly StatementService _statements;

        public StatementsController(StatementService statements)
        {
            _statements = statements;
        }

        /// <summary>The statement of one customer for one month, such as "2015-10".</summary>
        public Page Month(int id, string month)
        {
            DateTime monthStart;
            if (!DateTime.TryParseExact(month, "yyyy-MM", CultureInfo.InvariantCulture, DateTimeStyles.None, out monthStart))
            {
                return NotFound();
            }

            var statement = _statements.ForMonth(id, monthStart);
            return statement == null ? NotFound() : View("StatementPage", new StatementModel(statement));
        }
    }
}
