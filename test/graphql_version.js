import assert from 'assert';
import {
  graphQLVersionIssue,
  commentDescriptionsIssue,
} from '../src/graphql_version.js';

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

describe('commentDescriptionsIssue', () => {
  // See https://github.com/cjoudrey/graphql-schema-linter/issues/320
  ['16.0.0', '16.9.0', '17.0.0'].forEach((version) => {
    it(`warns that commentDescriptions has no effect with graphql ${version}`, () => {
      const issue = commentDescriptionsIssue(version, true);

      assert.equal(issue.type, 'warning');
      assert.equal(issue.field, 'comment-descriptions');
      assert(issue.message.includes(`graphql ${version}`), issue.message);
      assert(issue.message.includes('use graphql 15'), issue.message);
    });
  });

  it('does not warn when commentDescriptions is not enabled', () => {
    assert.equal(commentDescriptionsIssue('16.9.0', false), null);
    assert.equal(commentDescriptionsIssue('16.9.0', undefined), null);
  });

  ['15.0.0', '15.8.0'].forEach((version) => {
    it(`does not warn with graphql ${version}, which supports it`, () => {
      assert.equal(commentDescriptionsIssue(version, true), null);
    });
  });
});
