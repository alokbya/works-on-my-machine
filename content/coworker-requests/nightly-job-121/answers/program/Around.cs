using ThirdPrairie.Data;

namespace NightlyJob.Steps
{
    public interface IJobLog
    {
        void Write(string line);
    }
}

namespace NightlyJob.Tests
{
    public class NoLog : NightlyJob.Steps.IJobLog
    {
        public void Write(string line)
        {
        }
    }

    public static class TestDatabase
    {
        public static Database Open()
        {
            var database = new Database("Data Source=nightly.db");
            database.Query("DELETE FROM fees");
            return database;
        }
    }
}
