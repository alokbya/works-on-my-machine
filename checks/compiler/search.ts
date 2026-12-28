// "Find All References", "Go to Implementation" and "Go to Base or Interface", in the bank's code and in C# that is
// harder to read.

import assert from "node:assert/strict";
import type { Page } from "playwright-core";
import type { CodeSearch } from "../../src/developer-tools/csharp/client.ts";
import type { SourceFiles } from "../../src/shared/computer.ts";
import { BANK } from "../bank-files.ts";
import type {} from "./main.ts";

/** One project that uses another one. Every line that a search can find ends in a comment with a name for that line. */
const shop: SourceFiles = {
  "Core/Core.csproj": "<Project />",
  "Core/Core.cs": `using System;
using Wares = System.Collections.Generic.List<Core.Ware>;

namespace Core
{
    public interface IPriced { decimal Price { get; } } // IPriced
    public interface IStore<T> : IDisposable // IStore
    {
        T Find(int id); // IStore.Find
    }

    public abstract class Ware : IPriced // Ware
    {
        protected Ware() : this("nothing") { } // Ware()
        protected Ware(string name) { Name = name; } // Ware(name)
        public string Name { get; } // Name
        public abstract decimal Price { get; } // Ware.Price
        public virtual string Say() { return Name; } // Ware.Say
    }

    public class Lonely { public int Find(int id) { return id; } } // Lonely
}
`,
  "Shop/Shop.csproj": `<Project><ProjectReference Include="..\\Core\\Core.csproj" /></Project>`,
  "Shop/Shop.cs": `using System.Linq;
using Core;

namespace Shop
{
    public class Lamp : Ware // Lamp
    {
        public Lamp(string name) : base(name) { } // Lamp()
        public override decimal Price { get { return 9.95m; } } // Lamp.Price
        public override string Say() { return "Light: " + base.Say(); } // Lamp.Say
    }

    public class BigLamp : Lamp // BigLamp
    {
        public BigLamp() : base("big") { } // BigLamp()
        public override string Say() { return "Big. " + base.Say(); } // BigLamp.Say
    }

    public class Store : IStore<Ware> // Store
    {
        Ware IStore<Ware>.Find(int id) { return new BigLamp(); } // Store.Find
        public void Dispose() { } // Dispose
    }

    public static class Till
    {
        public static decimal Total(this Lamp[] lamps) { return lamps.Sum(lamp => lamp.Price); } // Total
        public static string Sell(IStore<Ware> store, Lonely lonely) // Sell
        {
            var ware = store.Find(lonely.Find(1)); // finding
            return ware.Say() + new[] { new Lamp("small") }.Total(); // selling
        }
    }
}
`,
};

export async function checkSearch(page: Page, check: (name: string, action: () => unknown) => Promise<void>, files: SourceFiles): Promise<void> {
  /** Searches for the name `word`, at the place where it is in the first line of `file` with the text `line`. */
  const ask = async (code: SourceFiles, what: CodeSearch, file: string, line: string, word: string) => {
    const lines = code[file]!.split("\n");
    const at = lines.findIndex((text) => text.includes(line));
    assert.ok(at >= 0, `${file} has no line with: ${line}`);
    const column = lines[at]!.indexOf(word, lines[at]!.indexOf(line)) + 2;
    const found = await page.evaluate((question) => window.compilerPage.search(...question), [what, code, file, at + 1, column] as const);
    assert.ok(found);
    return found.name === null ? null : {
      ...found,
      places: found.places.map((place) => {
        const text = code[place.file]!.split("\n")[place.line - 1]!;
        return { ...place, text, word: text.slice(place.column - 1, place.endColumn - 1) };
      }),
    };
  };
  /** The files that the bank's code gives for an answer. Those where the name is defined come with a star. */
  const inBank = async (what: CodeSearch, file: string, line: string, word: string) => {
    const found = await ask(files, what, file, line, word);
    assert.ok(found && found.places.every((place) => what === "references" ? place.word === found.name : place.isDefinition), JSON.stringify(found));
    return found.places.map(({ file: path, isDefinition }) => path.slice(path.lastIndexOf("/") + 1, -".cs".length) + (isDefinition ? "*" : ""));
  };

  await check("A repository's method is found with its interface, and without the methods of the same name", async () => {
    const all = ["CustomersController", "CustomerPageTests", "CustomerPageTests", "IAccountRepository*", "AccountRepository*"];
    assert.deepEqual(await inBank("references", BANK.customersController, "_accounts.ForCustomer", "ForCustomer"), all);
    assert.deepEqual(await inBank("references", BANK.accountRepository, "ForCustomer(int", "ForCustomer"), all);
    assert.deepEqual(await inBank("implementations", BANK.customersController, "_accounts.ForCustomer", "ForCustomer"), ["AccountRepository*"]);
    assert.deepEqual(await inBank("bases", BANK.accountRepository, "ForCustomer(int", "ForCustomer"), ["IAccountRepository*"]);
  });
  await check("A class is found with its constructor and its interface, in every project", async () => {
    assert.deepEqual(await inBank("references", BANK.accountRepository, "class AccountRepository", "AccountRepository"),
      ["ControllerFactory", "CustomerPageTests", "CustomerPageTests", "AccountRepository*", "AccountRepository*"]);
    assert.deepEqual(await inBank("references", BANK.controllerFactory, "new AccountRepository", "AccountRepository"),
      ["ControllerFactory", "CustomerPageTests", "AccountRepository*"]);
    assert.deepEqual(await inBank("implementations", BANK.customersController, "IAccountRepository _accounts", "IAccountRepository"), ["AccountRepository*"]);
    assert.deepEqual(await inBank("bases", BANK.controllerFactory, "new AccountRepository", "AccountRepository"), ["IAccountRepository*"]);
  });
  await check("Names from the bank's framework and from .NET have uses, and no file", async () => {
    const controllers = await inBank("implementations", BANK.customersController, ": Controller", "Controller");
    assert.deepEqual(controllers.sort(), ["BranchesController*", "CertificatesController*", "CustomersController*", "MonthsController*", "StatementsController*", "WiresController*"]);
    const base = await ask(files, "bases", BANK.customersController, "class CustomersController", "CustomersController");
    assert.deepEqual([base?.places, base?.elsewhere], [[], "Controller"]);
    const tests = await ask(files, "references", BANK.customerPageTests, "[Test]", "Test");
    assert.equal(tests?.places.length, Object.values(files).join("\n").split("[Test]").length - 1);
    assert.deepEqual((await ask(files, "implementations", BANK.program, "Console.WriteLine", "WriteLine"))?.places, []);
    assert.equal(await ask(files, "references", BANK.program, "public static void Main", "public"), null);
  });
  await check("A variable is only found in its own method", async () => {
    const uses = files[BANK.customersController]!.split("\n").filter((line) => /\bid\b/.test(line)).length;
    assert.deepEqual(await inBank("references", BANK.customersController, "_customers.Find(id)", "id"), [...Array<string>(uses - 1).fill("CustomersController"), "CustomersController*"]);
  });

  const inShop = async (what: CodeSearch, line: string, word: string) => {
    const file = Object.keys(shop).find((name) => shop[name]!.includes(line))!;
    const found = await ask(shop, what, file, line, word);
    return found?.places.map(({ text, isDefinition }) => (/ \/\/ (.+)$/.exec(text)?.[1] ?? text.trim()) + (isDefinition ? "*" : ""));
  };
  await check("Overrides, explicit implementations and constructors of a base class are found too", async () => {
    const say = ["Lamp.Say", "BigLamp.Say", "selling", "Ware.Say*", "Lamp.Say*", "BigLamp.Say*"];
    assert.deepEqual(await inShop("references", "ware.Say()", "Say"), say);
    assert.deepEqual(await inShop("references", "// BigLamp.Say", "Say"), undefined); // The comment is not a name.
    assert.deepEqual(await inShop("references", `return "Big. " + base.Say()`, "Say"), say);
    assert.deepEqual(await inShop("implementations", "ware.Say()", "Say"), ["Ware.Say*", "Lamp.Say*", "BigLamp.Say*"]);
    assert.deepEqual(await inShop("bases", `Say() { return "Big. "`, "Say"), ["Lamp.Say*", "Ware.Say*"]);
    assert.deepEqual(await inShop("references", "store.Find(", "Find"), ["finding", "IStore.Find*", "Store.Find*"]);
    assert.deepEqual(await inShop("references", "Ware>.Find", "Find"), ["finding", "IStore.Find*", "Store.Find*"]);
    assert.deepEqual(await inShop("implementations", "store.Find(", "Find"), ["Store.Find*"]);
    assert.deepEqual(await inShop("references", "lonely.Find(", "Find"), ["finding", "Lonely*"]);
    assert.deepEqual(await inShop("references", "Ware(string name)", "Ware"), ["Ware()", "Lamp()", "Ware(name)*"]);
    assert.deepEqual(await inShop("references", "public Lamp(string", "Lamp"), ["BigLamp()", "selling", "Lamp()*"]);
    assert.deepEqual(await inShop("references", "lamp.Price", "Price"), ["Total", "IPriced*", "Ware.Price*", "Lamp.Price*"]);
    assert.deepEqual(await inShop("implementations", "decimal Price { get; } }", "Price"), ["Lamp.Price*"]); // The one in Ware is abstract.
    assert.deepEqual(await inShop("references", ".Total();", "Total"), ["selling", "Total*"]);
  });
  await check("Classes are found along the whole line of base classes and interfaces", async () => {
    assert.deepEqual(await inShop("implementations", "interface IPriced", "IPriced"), ["Ware*", "Lamp*", "BigLamp*"]);
    assert.deepEqual(await inShop("implementations", ": Ware // Lamp", "Ware"), ["Lamp*", "BigLamp*"]);
    assert.deepEqual(await inShop("implementations", "class BigLamp", "BigLamp"), ["BigLamp*"]);
    assert.deepEqual(await inShop("bases", "class BigLamp", "BigLamp"), ["Lamp*", "Ware*", "IPriced*"]);
    const store = await ask(shop, "bases", "Shop/Shop.cs", "class Store", "Store");
    assert.deepEqual([store?.places.map(({ word }) => word), store?.elsewhere], [["IStore"], "IDisposable"]);
    assert.deepEqual(await inShop("implementations", "interface IStore", "IStore"), ["Store*"]);
  });
}
