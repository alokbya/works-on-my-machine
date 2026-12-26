using System.Collections.Generic;

namespace CustomerLookup.Core.Certificates
{
    public interface ICertificateRepository
    {
        /// <summary>All certificates, by number.</summary>
        IList<Certificate> All();
    }
}
