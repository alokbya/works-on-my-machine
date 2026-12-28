using System.Collections.Immutable;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.Text;
using ThirdPrairie.Web;

namespace WorksOnMyMachine.Compiler;

/// <summary>One version of a library that the bank's code can use. The folder "packages" next to this one has their code.</summary>
internal sealed record Package(string Id, string Version, byte[] Assembly, MetadataReference Reference)
{
    private const string Folder = "packages/";

    /// <summary>Everything that the game's place for packages has to offer, oldest version first.</summary>
    public static IReadOnlyList<Package> Shelf { get; } = [.. Resources.In(Folder).Where(name => name.EndsWith(".dll", StringComparison.Ordinal))
        .Select(Read)
        .OrderBy(package => package.Id, StringComparer.Ordinal).ThenBy(package => System.Version.Parse(package.Version))];

    /// <summary>What this version says about its own names, for <see cref="CodeDescription"/>.</summary>
    public KeyValuePair<string, IReadOnlyDictionary<string, string>> Comments =>
        new($"{Id} {Version}.0", CodeDescription.ReadComments(Encoding.UTF8.GetString(Resources.Read($"{Folder}{Id}-{Version}.xml"))));

    /// <summary>"packages/Rungs-1.4.2.dll" is version 1.4.2 of Rungs.</summary>
    private static Package Read(string resource)
    {
        var name = resource[Folder.Length..^".dll".Length];
        var dash = name.LastIndexOf('-');
        var assembly = Resources.Read(resource);
        return new Package(name[..dash], name[(dash + 1)..], assembly, MetadataReference.CreateFromImage(assembly));
    }
}

/// <summary>The packages that a project gets, and what is wrong with its list of packages.</summary>
internal sealed partial record PackagesInUse(IReadOnlyList<Package> All, ImmutableArray<Diagnostic> Problems)
{
    public static readonly PackagesInUse None = new([], []);

    private static readonly DiagnosticDescriptor NoSuchVersion = Mistake("PACK01", "Packhouse has no {0} {1}. It has {2}.");

    private static readonly DiagnosticDescriptor NotThere = Mistake(
        "PACK02",
        "There is no folder packages\\{0}.{1}, because packages.config {2}. The project and its packages.config have to name the same version. \"pack update {0}\" changes both.");

    private static readonly DiagnosticDescriptor TwoVersions = Mistake("PACK03", "{0} uses {1} {2}, and {3} uses {1} {4}. A program can only load one of them.");

    /// <summary>
    /// As in 2015, two files have to agree: packages.config says what is downloaded into the folder "packages", and the
    /// project says which file in that folder it uses. Packages that this game does not have on its shelf are left alone.
    /// </summary>
    public static PackagesInUse Read(string projectPath, string project, string listPath, string? list)
    {
        var problems = ImmutableArray.CreateBuilder<Diagnostic>();
        var listed = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        foreach (var entry in list is null ? [] : Entry().Matches(list).Select(match => match.Value))
        {
            var id = Id().Match(entry).Groups[1];
            var version = Version().Match(entry).Groups[1];
            var offered = Package.Shelf.Where(package => package.Id.Equals(id.Value, StringComparison.OrdinalIgnoreCase)).ToList();
            listed[id.Value] = version.Value;
            if (offered.Count > 0 && offered.All(package => package.Version != version.Value))
            {
                var start = list!.IndexOf(entry, StringComparison.Ordinal) + (version.Success ? version.Index : 0);
                problems.Add(Report(NoSuchVersion, listPath, list, start, version.Length, offered[0].Id, version.Value, string.Join(" and ", offered.Select(package => package.Version))));
            }
        }

        var found = new List<Package>();
        foreach (Match hint in Hint().Matches(project))
        {
            var (id, version) = (hint.Groups["id"].Value, hint.Groups["version"].Value);
            if (problems.Count > 0 || !Package.Shelf.Any(package => package.Id.Equals(id, StringComparison.OrdinalIgnoreCase)))
            {
                continue;
            }

            if (listed.GetValueOrDefault(id) == version)
            {
                found.Add(Package.Shelf.First(package => package.Id.Equals(id, StringComparison.OrdinalIgnoreCase) && package.Version == version));
            }
            else
            {
                problems.Add(Report(NotThere, projectPath, project, hint.Groups["id"].Index, id.Length + 1 + version.Length,
                    id, version, listed.TryGetValue(id, out var other) ? $"asks for {id} {other}" : $"does not list {id}"));
            }
        }

        return new PackagesInUse(found, problems.ToImmutable());
    }

    /// <summary>Adds the packages of the projects that a project uses. The program loads them together.</summary>
    public PackagesInUse With(ProjectFile project, IReadOnlyList<Project> references)
    {
        var all = All.ToList();
        var problems = Problems.ToBuilder();
        foreach (var reference in references)
        {
            foreach (var package in reference.File.Packages.All.Where(package => !all.Contains(package)))
            {
                if (all.Find(known => known.Id == package.Id) is { } other)
                {
                    problems.Add(Report(TwoVersions, project.Path, "", 0, 0, project.Name, package.Id, other.Version, reference.File.Name, package.Version));
                }
                else
                {
                    all.Add(package);
                }
            }
        }

        return new PackagesInUse(all, problems.ToImmutable());
    }

    public bool Equals(PackagesInUse? other) =>
        other is not null && All.SequenceEqual(other.All) && Problems.Select(problem => problem.ToString()).SequenceEqual(other.Problems.Select(problem => problem.ToString()));

    public override int GetHashCode() => All.Count;

    private static DiagnosticDescriptor Mistake(string code, string message) => new(code, code, message, "Packages", DiagnosticSeverity.Error, true);

    private static Diagnostic Report(DiagnosticDescriptor mistake, string file, string text, int start, int length, params object[] values)
    {
        var place = new TextSpan(start, length);
        return Diagnostic.Create(mistake, Location.Create(file, place, SourceText.From(text).Lines.GetLinePositionSpan(place)), values);
    }

    [GeneratedRegex("<package\\s[^>]*>")]
    private static partial Regex Entry();

    [GeneratedRegex("\\sid\\s*=\\s*\"([^\"]*)\"")]
    private static partial Regex Id();

    [GeneratedRegex("\\sversion\\s*=\\s*\"([^\"]*)\"")]
    private static partial Regex Version();

    [GeneratedRegex(@"<HintPath>[^<]*[\\/]packages[\\/](?<id>[A-Za-z][\w.]*?)\.(?<version>\d+(?:\.\d+)+)[\\/]")]
    private static partial Regex Hint();
}
