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
            AccountNumber = application.AccountNumber;
        }

        public string Applicant { get; }
        public string Purpose { get; }
        public string AccountNumber { get; }
    }
}
