using CustomerLookup.Core.Certificates;
using CustomerLookup.Server.Models;
using ThirdPrairie.Web;

namespace CustomerLookup.Server.Controllers
{
    public class CertificatesController : Controller
    {
        private readonly ICertificateRepository _certificates;

        public CertificatesController(ICertificateRepository certificates)
        {
            _certificates = certificates;
        }

        /// <summary>All certificates, and what each one earns in a month.</summary>
        public Page Index()
        {
            return View("CertificateList", new CertificateListModel(_certificates.All()));
        }
    }
}
