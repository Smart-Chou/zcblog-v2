import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as ts from "typescript";
import { describe, expect, it } from "vitest";
import { validateOverlay } from "../../../scripts/gates/verify-overlay.mjs";

const repoRoot = fileURLToPath(new URL("../../../", import.meta.url));
const CONFIG_FILES = ["feature.ts", "site.ts", "services.ts", "ui.ts"];
const OVERLAYS = ["theme-template", "apps/demo"];

function parseConfig(relPath: string): ts.SourceFile {
    const abs = path.join(repoRoot, relPath);
    return ts.createSourceFile(
        abs,
        readFileSync(abs, "utf8"),
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.TS,
    );
}

function isExported(node: ts.Node): boolean {
    const modifiers = ts.canHaveModifiers(node) ? ts.getModifiers(node) : undefined;
    return modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword) ?? false;
}

function exportedSymbols(source: ts.SourceFile): Map<string, ts.Statement> {
    const symbols = new Map<string, ts.Statement>();
    for (const statement of source.statements) {
        if (!isExported(statement)) continue;
        if (ts.isVariableStatement(statement)) {
            for (const declaration of statement.declarationList.declarations) {
                if (ts.isIdentifier(declaration.name)) {
                    symbols.set(declaration.name.text, statement);
                }
            }
            continue;
        }
        if (
            ts.isInterfaceDeclaration(statement) ||
            ts.isTypeAliasDeclaration(statement) ||
            ts.isFunctionDeclaration(statement) ||
            ts.isClassDeclaration(statement)
        ) {
            if (statement.name) symbols.set(statement.name.text, statement);
        }
    }
    return symbols;
}

function memberName(member: { name?: ts.PropertyName }): string | undefined {
    if (!member.name) return undefined;
    if (
        ts.isIdentifier(member.name) ||
        ts.isStringLiteral(member.name) ||
        ts.isNumericLiteral(member.name)
    ) {
        return member.name.text;
    }
    return member.name.getText();
}

function interfaceMembers(source: ts.SourceFile, name: string): string[] | undefined {
    const declaration = exportedSymbols(source).get(name);
    if (!declaration || !ts.isInterfaceDeclaration(declaration)) return undefined;
    return declaration.members
        .map(memberName)
        .filter((member): member is string => member !== undefined)
        .sort();
}

function objectLiteralKeys(source: ts.SourceFile, name: string): string[] | undefined {
    for (const statement of source.statements) {
        if (!isExported(statement) || !ts.isVariableStatement(statement)) continue;
        for (const declaration of statement.declarationList.declarations) {
            if (!ts.isIdentifier(declaration.name) || declaration.name.text !== name) continue;
            let initializer = declaration.initializer;
            while (
                initializer &&
                (ts.isAsExpression(initializer) ||
                    ts.isSatisfiesExpression(initializer) ||
                    ts.isParenthesizedExpression(initializer))
            ) {
                initializer = initializer.expression;
            }
            if (!initializer || !ts.isObjectLiteralExpression(initializer)) return undefined;
            return initializer.properties
                .map((property) => (property.name ? memberName(property) : undefined))
                .filter((key): key is string => key !== undefined)
                .sort();
        }
    }
    return undefined;
}

function walkFiles(dir: string, relBase = ""): string[] {
    const out: string[] = [];
    for (const entry of readdirSync(path.join(dir, relBase), { withFileTypes: true })) {
        const rel = relBase ? `${relBase}/${entry.name}` : entry.name;
        if (entry.isDirectory()) out.push(...walkFiles(dir, rel));
        else if (entry.isFile()) out.push(rel);
    }
    return out;
}

describe("theme-template drift gate", () => {
    it("theme-template and apps/demo overlay fields are complete", () => {
        for (const overlay of OVERLAYS) {
            const result = validateOverlay(repoRoot, overlay);
            expect(
                result.problems,
                `${overlay} overlay problems: ${result.problems.join("; ")}`,
            ).toEqual([]);
            expect(result.ok, `${overlay} validateOverlay must pass`).toBe(true);
        }
    });

    for (const file of CONFIG_FILES) {
        it(`${file} config exported symbols match across all three sources`, () => {
            const root = exportedSymbols(parseConfig(`src/config/${file}`));
            const rootNames = [...root.keys()].sort();
            for (const overlay of OVERLAYS) {
                const got = exportedSymbols(parseConfig(`${overlay}/src/config/${file}`));
                const gotNames = [...got.keys()].sort();
                const missing = rootNames.filter((name) => !got.has(name));
                const extra = gotNames.filter((name) => !root.has(name));
                expect(
                    { missing, extra },
                    `${overlay}/src/config/${file}: exports drift from src/config/${file} (missing: ${missing.join(", ") || "none"}; extra exports: ${extra.join(", ") || "none"})`,
                ).toEqual({ missing: [], extra: [] });
            }
        });

        it(`${file} interface fields and const top-level keys do not drift`, () => {
            const root = parseConfig(`src/config/${file}`);
            for (const overlay of OVERLAYS) {
                const copy = parseConfig(`${overlay}/src/config/${file}`);
                for (const name of exportedSymbols(root).keys()) {
                    const rootMembers = interfaceMembers(root, name);
                    if (!rootMembers) continue;
                    const copyMembers = interfaceMembers(copy, name);
                    expect(
                        copyMembers,
                        `${overlay}/src/config/${file}: interface ${name} missing`,
                    ).toBeDefined();
                    const got = copyMembers ?? [];
                    const missing = rootMembers.filter((member) => !got.includes(member));
                    const extra = got.filter((member) => !rootMembers.includes(member));
                    expect(
                        { missing, extra },
                        `${overlay}/src/config/${file}: interface ${name} fields drift from src/config/${file} (missing: ${missing.join(", ") || "none"}; extra: ${extra.join(", ") || "none"})`,
                    ).toEqual({ missing: [], extra: [] });
                }
                for (const name of exportedSymbols(root).keys()) {
                    const rootKeys = objectLiteralKeys(root, name);
                    if (!rootKeys) continue;
                    const copyKeys = objectLiteralKeys(copy, name);
                    if (!copyKeys) {
                        expect(
                            copyKeys,
                            `${overlay}/src/config/${file}: const ${name} missing`,
                        ).toBeDefined();
                        continue;
                    }
                    const missing = rootKeys.filter((key) => !copyKeys.includes(key));
                    expect(
                        missing,
                        `${overlay}/src/config/${file}: const ${name} missing top-level keys: ${missing.join(", ")}`,
                    ).toEqual([]);
                }
            }
        });
    }

    it("baseline does not shadow theme-template files", () => {
        for (const rel of [
            "theme-template/src/config/index.ts",
            "theme-template/src/config/radio.ts",
            "theme-template/src/config/radio-flags.ts",
            "theme-template/src/data/i18n",
        ]) {
            expect(existsSync(path.join(repoRoot, rel)), `${rel} must not exist in baseline`).toBe(
                false,
            );
        }
    });

    it("placeholder dirs have no dead manifest and do not mention tailwindcss", () => {
        expect(
            existsSync(path.join(repoRoot, "theme-template/package.json")),
            "theme-template/package.json must not exist",
        ).toBe(false);
        const pattern = /tailwindcss|@tailwindcss\//;
        for (const overlay of OVERLAYS) {
            const dir = path.join(repoRoot, overlay);
            for (const rel of walkFiles(dir)) {
                const content = readFileSync(path.join(dir, rel), "utf8");
                expect(
                    pattern.test(content),
                    `${overlay}/${rel} must not reference tailwindcss`,
                ).toBe(false);
            }
        }
    });
});
