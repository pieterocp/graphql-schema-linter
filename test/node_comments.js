import assert from 'assert';
import { parse } from 'graphql';
import {
  getLeadingComments,
  getTrailingComment,
  getAttachedComments,
} from '../src/util/node_comments';

const fieldsOf = (sdl) => parse(sdl).definitions[0].fields;

describe('node comments', () => {
  describe('getLeadingComments', () => {
    it('returns the comment lines directly above a node', () => {
      const [a] = fieldsOf('type A {\n  # one\n  #two\n  a: String\n}');
      assert.deepEqual(getLeadingComments(a), [' one', 'two']);
    });

    it('ignores a comment separated by a blank line', () => {
      const [a] = fieldsOf('type A {\n  # one\n\n  a: String\n}');
      assert.deepEqual(getLeadingComments(a), []);
    });

    it('ignores the trailing comment of the previous line', () => {
      const [, b] = fieldsOf('type A {\n  a: String # about a\n  b: String\n}');
      assert.deepEqual(getLeadingComments(b), []);
    });

    it('finds comments between a description and the name', () => {
      const [a] = fieldsOf(
        'type A {\n  # above\n  "Description"\n  # between\n  a: String\n}'
      );
      assert.deepEqual(getLeadingComments(a), [' above', ' between']);
    });

    it('returns nothing when there are no comments', () => {
      const [a] = fieldsOf('type A {\n  a: String\n}');
      assert.deepEqual(getLeadingComments(a), []);
    });
  });

  describe('getTrailingComment', () => {
    it('returns the comment at the end of the line', () => {
      const [a] = fieldsOf('type A {\n  a: String @deprecated # trailing\n}');
      assert.equal(getTrailingComment(a), ' trailing');
    });

    it('does not return a comment on the next line', () => {
      const [a] = fieldsOf(
        'type A {\n  a: String\n  # next line\n  b: String\n}'
      );
      assert.strictEqual(getTrailingComment(a), null);
    });

    it('returns null when there is none', () => {
      const [a] = fieldsOf('type A {\n  a: String\n}');
      assert.strictEqual(getTrailingComment(a), null);
    });
  });

  describe('getAttachedComments', () => {
    it('combines the leading and trailing comments', () => {
      const [a] = fieldsOf('type A {\n  # lead\n  a: String # trail\n}');
      assert.deepEqual(getAttachedComments(a), [' lead', ' trail']);
    });
  });
});
