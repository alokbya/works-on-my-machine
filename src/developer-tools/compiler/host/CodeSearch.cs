using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;

namespace WorksOnMyMachine.Compiler;

/// <summary>What a search found. <c>Elsewhere</c> names a result without a file in the bank's code, such as "Controller".</summary>
internal sealed record FoundNames(string Name, IReadOnlyList<FoundPlace> Places, string? Elsewhere = null);

internal sealed record FoundPlace(Location Location, bool IsDefinition);

/// <summary>Searches all projects, for "Find All References", "Go to Implementation" and "Go to Base or Interface".</summary>
internal sealed class CodeSearch(IReadOnlyList<Project> projects)
{
    /// <summary>
    /// Every place with this name. A method that implements an interface is mostly called through that interface, so the
    /// uses of both count, whichever of them the player asks about.
    /// </summary>
    public FoundNames References(SyntaxToken token, ISymbol meaning)
    {
        var wanted = CodeNavigation.Written(meaning);
        var family = FamilyOf(wanted);
        var name = NameOf(wanted);
        // "int" stands for Int32, and [Test] for TestAttribute.
        var words = new HashSet<string> { name, token.Parent is PredefinedTypeSyntax ? token.Text : name };
        if (name.EndsWith("Attribute", StringComparison.Ordinal))
        {
            words.Add(name[..^"Attribute".Length]);
        }

        var places = new List<FoundPlace>();
        foreach (var project in projects)
        {
            foreach (var tree in project.Files.Select(file => file.Tree))
            {
                SemanticModel? model = null;
                // Reading words is much faster than asking what each of them means.
                foreach (var word in tree.GetRoot().DescendantTokens().Where(word => words.Contains(word.ValueText) || IsOtherConstructor(word)))
                {
                    model ??= project.Compilation.GetSemanticModel(tree);
                    if (CodeNavigation.MeaningOf(model, word) is { } found && family.Contains(KeyOf(found)))
                    {
                        places.Add(new FoundPlace(word.GetLocation(), model.GetDeclaredSymbol(word.Parent!) is not null));
                    }
                }
            }
        }

        // The uses come first. They are what the player asked for, and there is not much room below the code.
        return new FoundNames(name, [.. places.OrderBy(place => place.IsDefinition)]);
    }

    /// <summary>The "base" or "this" in "public Child(int id) : base(id)".</summary>
    private static bool IsOtherConstructor(SyntaxToken word) =>
        word.Parent is ConstructorInitializerSyntax && (word.IsKind(SyntaxKind.BaseKeyword) || word.IsKind(SyntaxKind.ThisKeyword));

    /// <summary>The code that runs behind a name: for an interface the classes, for one of its methods the methods in those classes.</summary>
    public FoundNames Implementations(ISymbol meaning)
    {
        var wanted = CodeNavigation.Written(meaning);
        var key = KeyOf(wanted);
        IEnumerable<ISymbol> found = wanted is INamedTypeSymbol
            ? Types().Where(type => type.TypeKind != TypeKind.Interface && BasesOf(type).Any(other => KeyOf(other) == key))
            : Follow(wanted, pair => pair.Base, pair => pair.Member).Where(member => !member.IsAbstract);
        return Describe(wanted, wanted.IsAbstract ? found : found.Prepend(wanted));
    }

    /// <summary>The base classes and interfaces of a class, or the methods that a method overrides or implements.</summary>
    public FoundNames Bases(ISymbol meaning)
    {
        var wanted = CodeNavigation.Written(meaning);
        wanted = wanted is IMethodSymbol { MethodKind: MethodKind.Constructor } ? wanted.ContainingType : wanted;
        return Describe(wanted, wanted is INamedTypeSymbol type ? BasesOf(type) : Follow(wanted, pair => pair.Member, pair => pair.Base));
    }

    private static FoundNames Describe(ISymbol wanted, IEnumerable<ISymbol> found)
    {
        var symbols = found.Select(CodeNavigation.Written).DistinctBy(KeyOf).ToList();
        var places = symbols.SelectMany(symbol => symbol.Locations).Where(location => location.IsInSource);
        return new FoundNames(
            NameOf(wanted),
            [.. places.Select(location => new FoundPlace(location, true))],
            symbols.Find(symbol => !symbol.Locations.Any(location => location.IsInSource))?.Name);
    }

    /// <summary>
    /// Says whether two symbols are the same one. Each project has its own symbols for what it uses from other projects and
    /// from .NET, so the symbols themselves cannot be compared.
    /// </summary>
    private static string KeyOf(ISymbol symbol)
    {
        var written = CodeNavigation.Written(symbol);
        return written is INamespaceSymbol
            ? written.ToDisplayString()
            : written.Locations.FirstOrDefault(location => location.IsInSource) is { } place
            ? $"{place.SourceTree!.FilePath}:{place.SourceSpan.Start}"
            : $"{written.ContainingAssembly?.Name}:{written.GetDocumentationCommentId() ?? written.ToDisplayString()}";
    }

    /// <summary>The name as the code has it. A constructor has the name of its class.</summary>
    private static string NameOf(ISymbol symbol) => symbol is IMethodSymbol { MethodKind: MethodKind.Constructor }
        ? symbol.ContainingType.Name
        : symbol.Name[(symbol.Name.LastIndexOf('.') + 1)..]; // "IShop.Open", if a method belongs to one interface only

    /// <summary>A class with its constructors, or a method with all methods that a call of it could mean.</summary>
    private HashSet<string> FamilyOf(ISymbol wanted)
    {
        var family = new HashSet<string> { KeyOf(wanted) };
        if (wanted is INamedTypeSymbol type)
        {
            family.UnionWith(type.InstanceConstructors.Select(KeyOf));
        }
        else if (wanted is IMethodSymbol or IPropertySymbol or IEventSymbol)
        {
            var pairs = Inheritance().Select(pair => (Member: KeyOf(pair.Member), Base: KeyOf(pair.Base))).ToList();
            while (pairs.Find(pair => family.Contains(pair.Member) != family.Contains(pair.Base)) is { Member: not null } related)
            {
                family.Add(related.Member);
                family.Add(related.Base);
            }
        }

        return family;
    }

    /// <summary>All members that can be reached from one member in one direction, up or down.</summary>
    private List<ISymbol> Follow(ISymbol start, Func<(ISymbol Member, ISymbol Base), ISymbol> from, Func<(ISymbol Member, ISymbol Base), ISymbol> to)
    {
        var pairs = Inheritance().Select(pair => (From: KeyOf(from(pair)), To: to(pair))).ToList();
        var reached = new List<ISymbol> { start };
        for (var next = 0; next < reached.Count; next++)
        {
            var key = KeyOf(reached[next]);
            reached.AddRange(pairs.Where(pair => pair.From == key && !reached.Exists(other => KeyOf(other) == KeyOf(pair.To))).Select(pair => pair.To).DistinctBy(KeyOf).ToList());
        }

        return reached[1..];
    }

    /// <summary>Every member in the bank's code that overrides or implements another one, together with that one.</summary>
    private IEnumerable<(ISymbol Member, ISymbol Base)> Inheritance()
    {
        foreach (var type in Types().Where(type => type.TypeKind is TypeKind.Class or TypeKind.Struct))
        {
            foreach (var member in type.GetMembers())
            {
                ISymbol? overridden = member switch
                {
                    IMethodSymbol method => method.OverriddenMethod,
                    IPropertySymbol property => property.OverriddenProperty,
                    IEventSymbol @event => @event.OverriddenEvent,
                    _ => null,
                };
                if (overridden is not null)
                {
                    yield return (member, overridden);
                }
            }

            foreach (var wanted in type.AllInterfaces.SelectMany(contract => contract.GetMembers()))
            {
                if (type.FindImplementationForInterfaceMember(wanted) is { } member)
                {
                    yield return (member, wanted);
                }
            }
        }
    }

    /// <summary>Without what every type has, such as "object".</summary>
    private static IEnumerable<INamedTypeSymbol> BasesOf(INamedTypeSymbol type)
    {
        for (var above = type.BaseType; above is { SpecialType: SpecialType.None }; above = above.BaseType)
        {
            yield return above;
        }

        foreach (var contract in type.AllInterfaces)
        {
            yield return contract;
        }
    }

    private IEnumerable<INamedTypeSymbol> Types()
    {
        return projects.SelectMany(project => In(project.Compilation.Assembly.GlobalNamespace));

        static IEnumerable<INamedTypeSymbol> In(INamespaceOrTypeSymbol place) => place.GetMembers().OfType<INamespaceOrTypeSymbol>()
            .SelectMany(inside => inside is INamedTypeSymbol type ? In(type).Prepend(type) : In(inside));
    }
}
