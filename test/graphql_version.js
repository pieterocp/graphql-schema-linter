import assert from 'assert';
import { graphQLVersionIssue } from '../src/graphql_version.js';

describe('graphQLVersionIssue', () => {
  ['15.0.0', '15.8.0', '16.0.0', '16.9.0', '16.0.0-rc.1'].forEach((version) => {
    it(`accepts supported graphql ${version}`, () => {
      assert.equal(graphQLVersionIssue(version), null);
    });
  });

  // See https://github.com/cjoudrey/graphql-schema-linter/issues/332
  ['14.7.0', '14.0.0', '0.13.2'].forEach((version) => {
    it(`errors for unsupported older graphql ${version}`, () => {
      const issue = graphQLVersionIssue(version);

      assert.equal(issue.type, 'error');
      assert.equal(issue.field, 'graphql');
      assert(
        issue.message.includes(`graphql ${version} is installed`),
        issue.message
      );
      assert(issue.message.includes('^15.0.0 || ^16.0.0'), issue.message);
    });
  });

  ['17.0.0', '17.0.0-alpha.2', '18.1.0'].forEach((version) => {
    it(`warns, but does not error, for untested newer graphql ${version}`, () => {
      const issue = graphQLVersionIssue(version);

      assert.equal(issue.type, 'warning');
      assert.equal(issue.field, 'graphql');
      assert(issue.message.includes('not been tested'), issue.message);
    });
  });

  it('errors when the version cannot be parsed', () => {
    assert.equal(graphQLVersionIssue(undefined).type, 'error');
    assert.equal(graphQLVersionIssue('').type, 'error');
  });
});
