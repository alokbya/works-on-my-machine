using System;
using ThirdPrairie.Web;

namespace CustomerLookup.Server.Infrastructure
{
    /// <summary>Writes one line for every request into the server's window.</summary>
    public class ConsoleRequestLog : IRequestLog
    {
        public void Finished(string path, int status)
        {
            Console.WriteLine("GET " + path + " " + status);
        }

        public void Failed(string path, Exception exception)
        {
            Console.WriteLine("GET " + path + " 500 " + exception.GetType().Name + ": " + exception.Message);
        }
    }
}
