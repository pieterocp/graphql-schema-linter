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

// graphql 16 removed support for comment descriptions (`# Like this`) from
// `buildASTSchema`, so `commentDescriptions` is silently ignored there and every
// commented definition is reported as missing a description (see issue #320).
// Returns a warning issue when that option is enabled on such a version.
export function commentDescriptionsIssue(graphqlVersion, commentDescriptions) {
  if (!commentDescriptions) {
    return null;
  }

  if (!(parseInt(graphqlVersion, 10) >= 16)) {
    return null;
  }

  return {
    message:
      `The commentDescriptions option has no effect with graphql ${graphqlVersion}, ` +
      'which no longer supports descriptions written as comments. ' +
      'Define descriptions as strings ("Description" or """Description""") instead, ' +
      'or use graphql 15.',
    field: 'comment-descriptions',
    type: 'warning',
  };
}
