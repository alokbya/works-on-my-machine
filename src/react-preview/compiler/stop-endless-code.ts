// Adds a call to a guard in front of every round of every loop, and at the start of every function. The guard throws
// when the player's code has run for too long. frame/guard.ts holds it.
//
// Not every browser gives a sandboxed frame its own process. Where the frame shares the game's thread, an endless loop
// would freeze the game, and nothing outside the frame could stop it. The README says what was measured.

import ts from "typescript";
import { GUARD } from "../frame/messages.ts";

/** The number of statements such as "use strict", which must stay at the start of a function. */
function directives(statements: ts.NodeArray<ts.Statement>): number {
  const first = statements.findIndex((statement) => !ts.isExpressionStatement(statement) || !ts.isStringLiteral(statement.expression));
  return first === -1 ? statements.length : first;
}

export const stopEndlessCode: ts.TransformerFactory<ts.SourceFile> = (context) => (file) => {
  const { factory } = context;

  /** The call counts as the code of `node`, so that the error names the line of the loop or function. */
  function guard(node: ts.Node): ts.Expression {
    const call = factory.createCallExpression(factory.createIdentifier(GUARD), undefined, []);
    return ts.setSourceMapRange(call, { pos: node.getStart(file), end: node.end });
  }

  function withGuard(body: ts.Node, owner: ts.Node): ts.Node {
    if (ts.isBlock(body)) {
      const start = directives(body.statements);
      return factory.updateBlock(body, [
        ...body.statements.slice(0, start),
        factory.createExpressionStatement(guard(owner)),
        ...body.statements.slice(start),
      ]);
    }
    return ts.isStatement(body)
      ? factory.createBlock([factory.createExpressionStatement(guard(owner)), body])
      : factory.createParenthesizedExpression(factory.createComma(guard(owner), body as ts.Expression));
  }

  function visit(node: ts.Node): ts.Node {
    // A constructor may have to call super() first, so it has no guard of its own. The loops inside it do.
    const body = ts.isIterationStatement(node, false)
      ? node.statement
      : ts.isFunctionLike(node) && !ts.isConstructorDeclaration(node) && "body" in node ? node.body : undefined;
    return ts.visitEachChild(node, (child) => child === body ? withGuard(visit(child), node) : visit(child), context);
  }

  return ts.visitEachChild(file, visit, context);
};
