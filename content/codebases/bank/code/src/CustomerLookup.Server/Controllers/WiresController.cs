using System.Globalization;
using CustomerLookup.Server.Models;
using ThirdPrairie.Web;

namespace CustomerLookup.Server.Controllers
{
    public class WiresController : Controller
    {
        /// <summary>What the branch charges for a wire of an amount, such as "1250.50".</summary>
        public Page Fee(string amount)
        {
            decimal dollars;
            if (!decimal.TryParse(amount, NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture, out dollars) || dollars == 0)
            {
                return NotFound();
            }

            return View("WirePage", new WireModel(dollars));
        }
    }
}
