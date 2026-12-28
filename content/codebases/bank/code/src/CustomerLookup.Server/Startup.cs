using System.Configuration;
using CustomerLookup.Server.Infrastructure;
using ThirdPrairie.Data;
using ThirdPrairie.Web;

namespace CustomerLookup.Server
{
    /// <summary>Puts the app together when the server starts.</summary>
    public class Startup : IStartup
    {
        public void Configuration(WebApplication app)
        {
            var database = new Database(ConfigurationManager.ConnectionStrings["CustomerDatabase"].ConnectionString);

            app.UseRequestLog(new ConsoleRequestLog());
            app.UsePages(ConfigurationManager.AppSettings["PagesFolder"]);
            app.UseControllers(new ControllerFactory(database));

            app.Routes.Map("/", controller: "Customers", action: "Index");
            app.Routes.Map("/customers", controller: "Customers", action: "Index");
            app.Routes.Map("/customers/{id}", controller: "Customers", action: "Details");
            app.Routes.Map("/customers/{id}/statements/{month}", controller: "Statements", action: "Month");
            app.Routes.Map("/branches", controller: "Branches", action: "Index");
            app.Routes.Map("/months/{month}", controller: "Months", action: "Month");
            app.Routes.Map("/certificates", controller: "Certificates", action: "Index");
            app.Routes.Map("/wires/{amount}", controller: "Wires", action: "Fee");
        }
    }
}
