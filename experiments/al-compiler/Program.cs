using System.Diagnostics;
using System.Text.Json;
using Microsoft.Dynamics.Nav.CodeAnalysis;
using Microsoft.Dynamics.Nav.CodeAnalysis.Syntax;

var root = args[0];
var packages = args.Length > 2 ? args[2] : null;
var clock = Stopwatch.StartNew();
var manifest = JsonDocument.Parse(File.ReadAllText(Path.Combine(root, "app.json"))).RootElement;
var files = Directory.EnumerateFiles(root, "*.al", SearchOption.AllDirectories).ToArray();
var trees = files.AsParallel().Select(f => SyntaxTree.ParseObjectText(File.ReadAllText(f), f)).ToArray();
var parsed = clock.ElapsedMilliseconds;
var syntaxErrors = trees.Sum(t => t.GetDiagnostics().Count(d => d.Severity == Microsoft.Dynamics.Nav.CodeAnalysis.Diagnostics.DiagnosticSeverity.Error));

var compilation = Compilation.Create(manifest.GetProperty("name").GetString(), manifest.GetProperty("publisher").GetString(),
    Version.Parse(manifest.GetProperty("version").GetString()), Guid.Parse(manifest.GetProperty("id").GetString()), null, trees);
if (packages != null) {
    var refs = new List<SymbolReferenceSpecification>();
    if (manifest.TryGetProperty("platform", out var platform)) refs.Add(SymbolReferenceSpecification.PlatformReference(Version.Parse(platform.GetString())));
    if (manifest.TryGetProperty("application", out var application)) refs.Add(SymbolReferenceSpecification.ApplicationReference(Version.Parse(application.GetString())));
    if (manifest.TryGetProperty("dependencies", out var deps)) foreach (var d in deps.EnumerateArray())
        refs.Add(new SymbolReferenceSpecification(d.GetProperty("publisher").GetString(), d.GetProperty("name").GetString(), Version.Parse(d.GetProperty("version").GetString()), false, Guid.Parse(d.GetProperty("id").GetString()), false, System.Collections.Immutable.ImmutableArray<Guid>.Empty));
    compilation = compilation.WithReferenceLoader(Microsoft.Dynamics.Nav.CodeAnalysis.SymbolReference.ReferenceLoaderFactory.CreateReferenceLoader(new[] { packages })).AddReferences(refs);
}

static IApplicationObjectTypeSymbol Owner(ISymbol s) { for (; s != null; s = s.ContainingSymbol) if (s is IApplicationObjectTypeSymbol o) return o; return null; }
static string Key(IApplicationObjectTypeSymbol o) => $"{o.Kind} {o.Name}";

var edges = new Dictionary<(string, string), int>(); var where = new System.Collections.Concurrent.ConcurrentDictionary<(string, string), string>();
var outside = new Dictionary<string, int>();
long asked = 0, found = 0, failed = 0;
var gate = new object();
Parallel.ForEach(trees, tree => {
    var model = compilation.GetSemanticModel(tree);
    var local = new Dictionary<(string, string), int>(); var localOutside = new Dictionary<string, int>();
    long a = 0, f = 0, x = 0;
    foreach (var node in tree.GetRoot().DescendantNodes().OfType<IdentifierNameSyntax>()) {
        a++;
        ISymbol symbol;
        try { symbol = model.GetSymbolInfo(node).Symbol; } catch { x++; continue; }
        if (symbol == null) continue;
        f++;
        var to = Owner(symbol); if (to == null) continue;
        var from = Owner(model.GetEnclosingSymbol(node.SpanStart)); if (from == null || ReferenceEquals(from, to) || Key(from) == Key(to)) continue;
        var key = (Key(from), Key(to));
        local[key] = local.GetValueOrDefault(key) + 1;
        where.TryAdd(key, $"{node.Parent.Kind}/{node.Parent.Parent?.Kind}|{symbol.Kind}|{Path.GetFileName(tree.FilePath)}:{tree.GetLineSpan(node.Span).StartLinePosition.Line + 1}|{node.Parent.ToString().Split('\n')[0].Trim()}");
        if (to.DeclaringSyntaxReference == null) localOutside[Key(to)] = localOutside.GetValueOrDefault(Key(to)) + 1;
    }
    lock (gate) { asked += a; found += f; failed += x; foreach (var (k, v) in local) edges[k] = edges.GetValueOrDefault(k) + v; foreach (var (k, v) in localOutside) outside[k] = outside.GetValueOrDefault(k) + v; }
});
var objects = compilation.GetDeclaredApplicationObjectSymbols();
var diagnostics = compilation.GetDiagnostics().Where(d => d.Severity == Microsoft.Dynamics.Nav.CodeAnalysis.Diagnostics.DiagnosticSeverity.Error).GroupBy(d => d.Id).OrderByDescending(g => g.Count()).Take(8).ToDictionary(g => g.Key, g => new { count = g.Count(), example = g.First().GetMessage() });
var result = new {
    files = files.Length, objects = objects.Length, parseMs = parsed, totalMs = clock.ElapsedMilliseconds, syntaxErrors,
    identifiers = asked, resolved = found, threw = failed, edges = edges.Count, references = edges.Values.Sum(),
    outside = outside.OrderByDescending(p => p.Value).Take(12).ToDictionary(p => p.Key, p => p.Value), diagnostics,
    memoryMb = Process.GetCurrentProcess().PeakWorkingSet64 / 1048576
};
Console.Error.WriteLine(JsonSerializer.Serialize(result, new JsonSerializerOptions { WriteIndented = true }));
if (args.Length > 1 && args[1] != "-") File.WriteAllText(args[1], JsonSerializer.Serialize(new { objects = objects.Select(Key).OrderBy(k => k), edges = edges.OrderBy(e => e.Key).Select(e => new[] { e.Key.Item1, e.Key.Item2, e.Value.ToString(), where[e.Key] }) }));

// A fourth argument: what every call reaches and which field every assignment writes, for calls.js.
if (args.Length > 3) {
    var calls = new System.Collections.Concurrent.ConcurrentBag<string[]>();
    Parallel.ForEach(trees, tree => {
        var model = compilation.GetSemanticModel(tree);
        string At(SyntaxNode node) => $"{Path.GetRelativePath(root, tree.FilePath).Replace('\\', '/')}:{tree.GetLineSpan(node.Span).StartLinePosition.Line + 1}";
        ISymbol Symbol(SyntaxNode node) { try { return model.GetSymbolInfo(node).Symbol; } catch { return null; } }
        foreach (var call in tree.GetRoot().DescendantNodes().OfType<InvocationExpressionSyntax>()) {
            var name = call.Expression is MemberAccessExpressionSyntax member ? member.Name : call.Expression;
            if (Symbol(name) is ISymbol symbol && Owner(symbol) is IApplicationObjectTypeSymbol owner && owner.DeclaringSyntaxReference != null) calls.Add(new[] { "call", At(call), Key(owner), symbol.Name });
        }
        foreach (var node in tree.GetRoot().DescendantNodes()) {
            var target = node is AssignmentStatementSyntax set ? set.Target : node is CompoundAssignmentStatementSyntax more ? more.Target : null;
            if (target == null) continue;
            var name = target is MemberAccessExpressionSyntax member ? member.Name : target;
            if (Symbol(name) is ISymbol symbol && symbol.Kind == SymbolKind.Field && Owner(symbol) is IApplicationObjectTypeSymbol owner && owner.DeclaringSyntaxReference != null) calls.Add(new[] { "field", At(node), Key(owner), symbol.Name });
        }
    });
    File.WriteAllText(args[3], JsonSerializer.Serialize(calls.OrderBy(c => c[1]).ThenBy(c => c[3])));
}
