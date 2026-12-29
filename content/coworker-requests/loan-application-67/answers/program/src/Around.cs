using LoanApplication.Core.Applications;
using LoanApplication.Data;
using LoanApplication.Server.Models;
using ThirdPrairie.Data;
using ThirdPrairie.Web;

namespace LoanApplication.Core.Applications
{
    public class Application
    {
        public int Id { get; set; }
        public string Applicant { get; set; }
        public string Purpose { get; set; }
        public string AccountEnding { get; set; }
    }

    public interface IApplicationRepository
    {
        Application Find(int id);
    }
}

namespace LoanApplication.Tests
{
    public static class TestDatabase
    {
        public static Database Open()
        {
            return new Database("Data Source=loans.db");
        }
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
            app.Routes.Map("/applications/{id}", controller: "Applications", action: "Details");
        }

        public Controller Create(string controllerName)
        {
            return new ApplicationsController();
        }
    }

    public class ApplicationsController : Controller
    {
        public Page Details(int id)
        {
            var application = new ApplicationRepository(LoanApplication.Tests.TestDatabase.Open()).Find(id);
            return application == null ? NotFound() : View("ApplicationPage", new ApplicationModel(application));
        }
    }
}
