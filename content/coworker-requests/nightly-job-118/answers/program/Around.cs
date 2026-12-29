using System;
using System.Collections.Generic;
using System.IO;

namespace NightlyJob.Files
{
    public interface IFileShare
    {
        IList<string> ReadLines(string name);
    }

    public interface IPause
    {
        void OneMinute();
    }
}

namespace NightlyJob.Steps
{
    public interface ILedger
    {
        void Finish(DateTime day, IList<string> payments);
    }

    public interface IJobLog
    {
        void Write(string line);
    }
}

namespace NightlyJob.Tests
{
    /// <summary>Answers after it has failed this many times.</summary>
    public class ShareThatFails : NightlyJob.Files.IFileShare
    {
        private int _failures;

        public ShareThatFails(int failures)
        {
            _failures = failures;
        }

        public IList<string> ReadLines(string name)
        {
            if (_failures-- > 0)
            {
                throw new IOException("The network path was not found.");
            }

            return new[] { name + ", line 1" };
        }
    }

    public class NoPause : NightlyJob.Files.IPause
    {
        public void OneMinute()
        {
        }
    }
}
