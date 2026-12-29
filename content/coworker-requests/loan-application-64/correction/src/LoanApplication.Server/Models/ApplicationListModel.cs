using System.Collections.Generic;
using System.Linq;
using LoanApplication.Core.Applications;

namespace LoanApplication.Server.Models
{
    /// <summary>What ApplicationList.tsx receives. The newest application comes first.</summary>
    public class ApplicationListModel
    {
        public ApplicationListModel(IEnumerable<Application> applications)
        {
            Applications = applications
                .OrderByDescending(application => application.ReceivedOn)
                .Select(application => new ApplicationRow(application))
                .ToList();
        }

        public IList<ApplicationRow> Applications { get; }
    }

    /// <summary>One application, as the list shows it.</summary>
    public class ApplicationRow
    {
        public ApplicationRow(Application application)
        {
            Id = application.Id;
            Applicant = application.Applicant;
            Purpose = application.Purpose;
            Amount = "$" + application.Amount.ToString("N0");
            ReceivedOn = application.ReceivedOn.ToString("M/d/yyyy");
        }

        public int Id { get; }
        public string Applicant { get; }
        public string Purpose { get; }
        public string Amount { get; }

        /// <summary>Such as "11/16/2015".</summary>
        public string ReceivedOn { get; }
    }
}
