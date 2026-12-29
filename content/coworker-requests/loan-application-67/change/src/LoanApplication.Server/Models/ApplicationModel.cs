using LoanApplication.Core.Applications;

namespace LoanApplication.Server.Models
{
    /// <summary>What ApplicationPage.tsx receives.</summary>
    public class ApplicationModel
    {
        public ApplicationModel(Application application)
        {
            Applicant = application.Applicant;
            Purpose = application.Purpose;
            AccountEnding = application.AccountEnding;
        }

        public string Applicant { get; }
        public string Purpose { get; }

        /// <summary>The last four digits. The server never gets to see the others.</summary>
        public string AccountEnding { get; }
    }
}
