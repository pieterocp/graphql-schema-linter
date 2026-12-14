import assert from 'assert';
import JSONFormatter from '../../src/formatters/json_formatter';

describe('JSONFormatter', () => {
  it('returns an array of errors in JSON format', () => {
    const errors = {
      'schema/query.graphql': [
        {
          message:
            'The field `Query.users` is deprecated but has no deprecation reason.',
          locations: [{ line: 4, column: 20 }],
          ruleName: 'deprecations-have-a-reason',
        },
      ],

      'schema/user.graphql': [
        {
          message: 'The field `User.email` is missing a description.',
          locations: [{ line: 3, column: 3 }],
          ruleName: 'fields-have-descriptions',
        },
      ],
    };

    assert.equal(
      JSONFormatter(errors),
      JSON.stringify({
        errors: [
          {
            message:
              'The field `Query.users` is deprecated but has no deprecation reason.',
            location: {
              line: 4,
              column: 20,
              file: 'schema/query.graphql',
            },
            rule: 'deprecations-have-a-reason',
          },
          {
            message: 'The field `User.email` is missing a description.',
            location: {
              line: 3,
              column: 3,
              file: 'schema/user.graphql',
            },
            rule: 'fields-have-descriptions',
          },
        ],
      })
    );
  });

  it('returns an empty array when there is no errors', () => {
    assert.equal(JSONFormatter({}), JSON.stringify({ errors: [] }));
  });

  // The formatter used to copy each file's errors with
  // `Array.prototype.push.apply(errors, fileErrors)`, which passes every error
  // as a separate argument and throws "RangeError: Maximum call stack size
  // exceeded" once a file has enough of them (somewhere above 125,000 in V8).
  // See https://github.com/cjoudrey/graphql-schema-linter/issues/297
  it('formats a very large number of errors in one file', () => {
    const count = 300000;
    const fileErrors = [];
    for (let i = 0; i < count; i++) {
      fileErrors.push({
        message: `Error ${i}`,
        locations: [{ line: i + 1, column: 1 }],
        ruleName: 'fields-have-descriptions',
      });
    }

    const result = JSON.parse(
      JSONFormatter({ 'schema/big.graphql': fileErrors })
    );

    assert.equal(result.errors.length, count);
    assert.deepEqual(result.errors[0], {
      message: 'Error 0',
      location: { line: 1, column: 1, file: 'schema/big.graphql' },
      rule: 'fields-have-descriptions',
    });
    assert.equal(result.errors[count - 1].message, `Error ${count - 1}`);
  });

  it('keeps errors from several files in order', () => {
    const error = (message) => ({
      message,
      locations: [{ line: 1, column: 1 }],
      ruleName: 'rule',
    });

    const result = JSON.parse(
      JSONFormatter({
        'a.graphql': [error('a1'), error('a2')],
        'b.graphql': [error('b1')],
      })
    );

    assert.deepEqual(
      result.errors.map((e) => `${e.location.file}:${e.message}`),
      ['a.graphql:a1', 'a.graphql:a2', 'b.graphql:b1']
    );
  });
});
