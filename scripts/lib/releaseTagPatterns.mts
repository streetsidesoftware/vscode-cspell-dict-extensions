const sharedPrefix = 'code-spell-checker-';

/**
 * The tag patterns that match the release tags of extensions, for a workflow's `on.push.tags`.
 *
 * A release tag is `<package name>@<version>`. One pattern covers every `code-spell-checker-` extension. Each other
 * extension gets a pattern of its own, so that the tags of the repo's other packages match nothing.
 *
 * @param packageNames - the extensions' package names
 */
export function releaseTagPatterns(packageNames: string[]): string[] {
    const patterns = packageNames.map((name) => (name.startsWith(sharedPrefix) ? `${sharedPrefix}*@*` : `${name}@*`));
    return [...new Set(patterns)];
}
