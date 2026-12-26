using System.Configuration;
using ThirdPrairie.Data;

namespace CustomerLookup.Tests
{
    /// <summary>The database with the twelve customers that the test site has.</summary>
    public static class TestDatabase
    {
        public static Database Open()
        {
            return new Database(ConfigurationManager.ConnectionStrings["CustomerDatabase"].ConnectionString);
        }
    }
}
