using CustomerLookup.Core.Branches;
using CustomerLookup.Server.Models;
using ThirdPrairie.Web;

namespace CustomerLookup.Server.Controllers
{
    public class BranchesController : Controller
    {
        private readonly BranchReport _report;

        public BranchesController(BranchReport report)
        {
            _report = report;
        }

        /// <summary>All branches, and how much of the bank each one is.</summary>
        public Page Index()
        {
            return View("BranchList", new BranchListModel(_report.Shares()));
        }
    }
}
