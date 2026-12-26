using System;
using System.Configuration;
using ThirdPrairie.Web;

namespace CustomerLookup.Server
{
    public static class Program
    {
        public static void Main(string[] args)
        {
            var address = ConfigurationManager.AppSettings["ListenOn"];

            using (var server = WebServer.Start<Startup>(address))
            {
                Console.WriteLine("Customer lookup is listening on " + address);
                server.WaitForShutdown();
            }
        }
    }
}
