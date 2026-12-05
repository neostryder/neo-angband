#!/usr/bin/env node
/**
 * Report the Core exports a mod reads and compare them with the compatibility promise.
 *
 *   node tools/mod-core-names.mjs [--fail-outside] MOD_FOLDER_OR_FILE ...
 *
 * Unpromised exports are allowed by default. Missing exports always fail.
 * An aggregate scan also reports promised exports that none of its inputs reads.
 */

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "@typescript/typescript6";

const here = new URL("../packages/core/", import.meta.url);
const promisedFile = new URL("mod-core-guaranteed.json", here);
const surfaceFile = new URL("mod-api-surface.json", here);
const sourceFile = /\.(?:[cm]?[jt]s|[jt]sx)$/iu;
const nonRuntimeFile = /\.(?:d|test|spec)\.[cm]?[jt]sx?$/iu;

function unwrap(node) {
  while (
    ts.isParenthesizedExpression(node) || ts.isAsExpression(node) ||
    ts.isTypeAssertionExpression(node) || ts.isNonNullExpression(node) ||
    ts.isSatisfiesExpression(node)
  ) {
    node = node.expression;
  }
  return node;
}

function literalName(node) {
  return ts.isStringLiteralLike(node) ? node.text : undefined;
}

function propertyName(node) {
  if (ts.isIdentifier(node)) return node.text;
  if (ts.isComputedPropertyName(node)) return literalName(node.expression);
  return literalName(node);
}

function nextNamespace(namespace, key) {
  if (namespace === "context" && key === "engine") return "engine";
  if ((namespace === "context" || namespace === "engine") && key === "core") return "core";
  return undefined;
}

/** Find statically named reads of the injected Core namespace in one file. */
export function scanCoreNames(source, filename = "plugin.ts") {
  filename = filename.replaceAll("\\", "/");
  const file = ts.createSourceFile(filename, source, ts.ScriptTarget.Latest, true);
  if (file.parseDiagnostics.length > 0) {
    const problem = ts.flattenDiagnosticMessageText(file.parseDiagnostics[0].messageText, "\n");
    throw new Error(`${filename}: ${problem}`);
  }
  const options = { allowJs: true, noLib: true, noResolve: true };
  const host = ts.createCompilerHost(options);
  host.getSourceFile = (name) => name === filename ? file : undefined;
  const checker = ts.createProgram([filename], options, host).getTypeChecker();
  const aliases = new Map();
  const names = new Set();
  const bindings = [];
  const reads = [];

  function namespaceOf(expression) {
    const node = unwrap(expression);
    if (ts.isIdentifier(node)) {
      const symbol = checker.getSymbolAtLocation(node);
      return aliases.get(symbol) ?? (node.text === "ctx" || node.text === "mod" ? "context" : undefined);
    }
    if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
      const key = ts.isPropertyAccessExpression(node) ? node.name.text : literalName(node.argumentExpression);
      return nextNamespace(namespaceOf(node.expression), key);
    }
    return undefined;
  }

  let changed;
  function bindProperty(key, target, namespace, symbol) {
    if (namespace === "core" && key !== undefined) names.add(key);
    const child = nextNamespace(namespace, key);
    if (child) bind(target, child, symbol);
  }

  function bind(pattern, namespace, assignmentSymbol) {
    if (ts.isIdentifier(pattern)) {
      const symbol = assignmentSymbol ?? checker.getSymbolAtLocation(pattern);
      if (symbol && !aliases.has(symbol)) {
        aliases.set(symbol, namespace);
        changed = true;
      }
    } else if (ts.isObjectBindingPattern(pattern)) {
      for (const entry of pattern.elements) {
        if (entry.dotDotDotToken) continue;
        bindProperty(propertyName(entry.propertyName ?? entry.name), entry.name, namespace);
      }
    } else if (ts.isObjectLiteralExpression(pattern)) {
      for (const entry of pattern.properties) {
        if (ts.isShorthandPropertyAssignment(entry)) {
          bindProperty(entry.name.text, entry.name, namespace, checker.getShorthandAssignmentValueSymbol(entry));
        } else if (ts.isPropertyAssignment(entry)) {
          bindProperty(propertyName(entry.name), entry.initializer, namespace);
        }
      }
    } else if (ts.isBinaryExpression(pattern) && pattern.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
      bind(pattern.left, namespace);
    }
  }

  function visit(node) {
    if (ts.isVariableDeclaration(node) && node.initializer) {
      bindings.push([node.name, node.initializer]);
    } else if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
      (ts.isIdentifier(node.left) || ts.isObjectLiteralExpression(node.left))) {
      bindings.push([node.left, node.right]);
    } else if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      const declaration = checker.getSymbolAtLocation(node.expression)?.valueDeclaration;
      const fn = declaration && ts.isVariableDeclaration(declaration) ? declaration.initializer : declaration;
      if (fn && (ts.isFunctionDeclaration(fn) || ts.isFunctionExpression(fn) || ts.isArrowFunction(fn))) {
        for (const [index, parameter] of fn.parameters.entries()) {
          const argument = node.arguments[index];
          if (!argument || ts.isSpreadElement(argument) || parameter.dotDotDotToken) break;
          bindings.push([parameter.name, argument]);
        }
      }
    } else if (ts.isParameter(node) && ts.isMethodDeclaration(node.parent) &&
      ["engineHooks", "engineTiles"].includes(propertyName(node.parent.name)) &&
      node === node.parent.parameters[0]) {
      bind(node.name, "context");
    } else if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
      const parent = node.parent;
      const writeOnly = ts.isDeleteExpression(parent) ||
        (ts.isBinaryExpression(parent) && parent.left === node &&
          parent.operatorToken.kind === ts.SyntaxKind.EqualsToken);
      if (!writeOnly) reads.push(node);
    }
    ts.forEachChild(node, visit);
  }
  visit(file);

  // A closure can read an alias whose assignment appears later in the file.
  do {
    changed = false;
    for (const [pattern, expression] of bindings) {
      const namespace = namespaceOf(expression);
      if (namespace) bind(pattern, namespace);
    }
  } while (changed);

  for (const node of reads) {
    if (namespaceOf(node.expression) !== "core") continue;
    const key = ts.isPropertyAccessExpression(node) ? node.name.text : literalName(node.argumentExpression);
    if (key !== undefined) names.add(key);
  }
  return [...names].sort();
}

function scanFolder(folder) {
  const names = new Set();
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || ["node_modules", "coverage"].includes(entry.name)) continue;
    const filename = join(folder, entry.name);
    if (entry.isDirectory()) {
      for (const name of scanFolder(filename)) names.add(name);
    } else if (entry.isFile() && sourceFile.test(entry.name) && !nonRuntimeFile.test(entry.name)) {
      for (const name of scanCoreNames(readFileSync(filename, "utf8"), filename)) names.add(name);
    }
  }
  return [...names].sort();
}

/** Compare each mod with both baselines and calculate unused names across the inputs. */
export function coreNameBudget(scans, promised, surface) {
  const contract = new Set(promised);
  const available = new Set(surface);
  const used = new Set();
  const mods = scans.map(({ input, names }) => {
    for (const name of names) used.add(name);
    return {
      input,
      outside: names.filter((name) => !contract.has(name)),
      missing: names.filter((name) => !available.has(name)),
    };
  });
  return { mods, unused: [...contract].filter((name) => !used.has(name)).sort() };
}

export function coreNameExitCode(mods, failOutside) {
  return mods.some(({ missing, outside }) => missing.length || (failOutside && outside.length)) ? 1 : 0;
}

function main(argv) {
  if (argv.includes("--help")) {
    process.stdout.write("Usage: node tools/mod-core-names.mjs [--fail-outside] MOD_FOLDER_OR_FILE ...\n");
    return;
  }
  const inputs = argv.filter((arg) => arg !== "--fail-outside");
  if (inputs.length === 0 || inputs.some((arg) => arg.startsWith("--"))) {
    throw new Error("expected one or more mod folders or files (see --help)");
  }
  const scans = inputs.map((input) => ({
    input,
    names: statSync(input).isDirectory()
      ? scanFolder(input)
      : scanCoreNames(readFileSync(input, "utf8"), input),
  }));
  const promised = JSON.parse(readFileSync(promisedFile, "utf8")).exports.map(({ name }) => name);
  const surface = JSON.parse(readFileSync(surfaceFile, "utf8")).exports;
  const { mods, unused } = coreNameBudget(scans, promised, surface);
  for (const { input, outside, missing } of mods) {
    process.stdout.write(`${input}: outside promise: ${outside.join(", ") || "none"}\n`);
    if (missing.length) process.stdout.write(`${input}: missing from Core: ${missing.join(", ")}\n`);
  }
  if (scans.length > 1) process.stdout.write(`Unused promised names: ${unused.join(", ") || "none"}\n`);
  process.exitCode = coreNameExitCode(mods, argv.includes("--fail-outside"));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
}
