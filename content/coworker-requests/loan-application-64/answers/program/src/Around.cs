using System;
using System.Collections.Generic;
using LoanApplication.Core.Applications;
using LoanApplication.Server.Models;
using ThirdPrairie.Web;

namespace LoanApplication.Core.Applications
{
    public class Application
    {
        public int Id { get; set; }
        public string Applicant { get; set; }
        public string Purpose { get; set; }
        public decimal Amount { get; set; }
        public DateTime ReceivedOn { get; set; }
    }
}

namespace LoanApplication.Server
{
    public static class Program
    {
        public static void Main(string[] args)
        {
            using (var server = WebServer.Start<Startup>("http://localhost:5001/"))
            {
                server.WaitForShutdown();
            }
        }
    }

    public class Startup : IStartup, IControllerFactory
    {
        public void Configuration(WebApplication app)
        {
            app.UsePages("LoanApplication.Pages/pages");
            app.UseControllers(this);
            app.Routes.Map("/applications/{list}", controller: "Applications", action: "List");
        }

        public Controller Create(string controllerName)
        {
            return new ApplicationsController();
        }
    }

    public class ApplicationsController : Controller
    {
        /// <param name="list">"last-week", or "autumn" for applications from three months.</param>
        public Page List(string list)
        {
            var days = list == "last-week"
                ? new[] { new DateTime(2015, 11, 10), new DateTime(2015, 11, 13), new DateTime(2015, 11, 12) }
                : new[] { new DateTime(2015, 9, 30), new DateTime(2015, 11, 9), new DateTime(2015, 10, 2), new DateTime(2015, 11, 16) };
            var applications = new List<Application>();
            foreach (var day in days)
            {
                applications.Add(new Application { Id = applications.Count + 1, Applicant = "Applicant", Purpose = "Tractor", Amount = 12000m, ReceivedOn = day });
            }

            return View("ApplicationList", new ApplicationListModel(applications));
        }
    }
}
