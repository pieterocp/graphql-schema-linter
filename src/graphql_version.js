// The versions of `graphql` that this package is tested with. Keep in sync
// with `peerDependencies` in package.json.
export const SUPPORTED_GRAPHQL_MAJORS = [15, 16];
export const SUPPORTED_GRAPHQL_RANGE = '^15.0.0 || ^16.0.0';

// Returns an issue (in the same shape as `Configuration#validate`) when the
// installed `graphql` version is not one we support, or `null` when it is.
//
// Package managers do not reliably enforce peer dependency ranges (Yarn v1 and
// pnpm only warn), so an unsupported `graphql` can end up installed and fail
// later with an obscure internal error such as
// `TypeError: typeInfo.enter is not a function` (see issue #332).
export function graphQLVersionIssue(graphqlVersion) {
  const major = parseInt(graphqlVersion, 10);

  if (SUPPORTED_GRAPHQL_MAJORS.includes(major)) {
    return null;
  }

  const requirement =
    `graphql-schema-linter requires graphql ${SUPPORTED_GRAPHQL_RANGE}, ` +
    `but graphql ${graphqlVersion} is installed.`;

  if (!(major > Math.max(...SUPPORTED_GRAPHQL_MAJORS))) {
    // Older than we support (or unparseable). validate() takes different
    // arguments in these versions, so continuing would crash.
    return {
      message: `${requirement} Please upgrade graphql.`,
      field: 'graphql',
      type: 'error',
    };
  }

  // Newer than we have tested. Try anyway, but let the user know.
  return {
    message: `${requirement} It has not been tested with this version, so results may be unreliable.`,
    field: 'graphql',
    type: 'warning',
  };
}
