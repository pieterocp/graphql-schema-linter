export default function JSONFormatter(errorsGroupedByFile) {
  const files = Object.keys(errorsGroupedByFile);

  // Build the list without spreading or `apply`ing one file's errors into
  // another array: both pass every error as a separate argument, which throws
  // "RangeError: Maximum call stack size exceeded" for very large numbers of
  // errors.
  const errors = [];

  files.forEach((file) => {
    errorsGroupedByFile[file].forEach((error) => {
      errors.push({
        message: error.message,
        location: {
          line: error.locations[0].line,
          column: error.locations[0].column,
          file: file,
        },
        rule: error.ruleName,
      });
    });
  });

  return JSON.stringify({
    errors,
  });
}
