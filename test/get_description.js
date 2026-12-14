import assert from 'assert';
import { parse } from 'graphql';
import { getDescription } from '../src/util/getDescription';

// graphql v15 has its own implementation, which ours is a port of. graphql v16
// removed it. When it is there we check ours gives the same answer.
let legacyGetDescription;
try {
  legacyGetDescription =
    require('graphql/utilities/extendSchema').getDescription;
} catch (e) {}

const on = { commentDescriptions: true };

const firstDefinition = (sdl) => parse(sdl).definitions[0];
const firstField = (sdl) => firstDefinition(sdl).fields[0];

describe('getDescription', () => {
  it('returns a string description', () => {
    assert.equal(getDescription(firstDefinition('"Foo" type A'), on), 'Foo');
    assert.equal(getDescription(firstDefinition('"Foo" type A'), {}), 'Foo');
    assert.equal(getDescription(firstDefinition('"Foo" type A')), 'Foo');
  });

  it('returns a block string description', () => {
    const node = firstDefinition('"""\n  Foo\n  bar\n"""\ntype A');
    assert.equal(getDescription(node, on), 'Foo\nbar');
  });

  it('prefers a string description over a comment', () => {
    const node = firstDefinition('# Comment\n"String"\ntype A');
    assert.equal(getDescription(node, on), 'String');
  });

  describe('with comment descriptions', () => {
    it('uses the comment above a type', () => {
      assert.equal(getDescription(firstDefinition('# Foo\ntype A'), on), 'Foo');
    });

    it('uses the comment above a field', () => {
      const node = firstField('type A {\n  # Foo\n  a: String\n}');
      assert.equal(getDescription(node, on), 'Foo');
    });

    it('joins consecutive comment lines and removes their indentation', () => {
      const node = firstDefinition('# Foo\n#  bar\n#   baz\ntype A');
      assert.equal(getDescription(node, on), 'Foo\n bar\n  baz');
    });

    it('ignores a comment separated from the definition by a blank line', () => {
      const node = firstDefinition('# Foo\n\ntype A');
      assert.strictEqual(getDescription(node, on), undefined);
    });

    it('ignores a comment at the end of the previous line', () => {
      const sdl = 'type A {\n  a: String # about a\n  b: String\n}';
      const b = parse(sdl).definitions[0].fields[1];
      assert.strictEqual(getDescription(b, on), undefined);
    });

    it('returns nothing when there is no comment', () => {
      assert.strictEqual(
        getDescription(firstDefinition('type A'), on),
        undefined
      );
    });

    it('does not use comments unless the option is enabled', () => {
      const node = firstDefinition('# Foo\ntype A');
      assert.strictEqual(getDescription(node, {}), undefined);
      assert.strictEqual(getDescription(node), undefined);
      assert.strictEqual(
        getDescription(node, { commentDescriptions: false }),
        undefined
      );
    });

    it('works for arguments, enum values and input fields', () => {
      const sdl = `
        type A {
          # Arg field
          f(
            # Arg
            x: Int
          ): Int
        }
        enum E {
          # Value
          ONE
        }
        input I {
          # Input field
          i: Int
        }
      `;
      const [a, e, i] = parse(sdl).definitions;

      assert.equal(getDescription(a.fields[0], on), 'Arg field');
      assert.equal(getDescription(a.fields[0].arguments[0], on), 'Arg');
      assert.equal(getDescription(e.values[0], on), 'Value');
      assert.equal(getDescription(i.fields[0], on), 'Input field');
    });
  });

  (legacyGetDescription ? describe : describe.skip)(
    'compared to graphql v15',
    () => {
      const schemas = [
        '# Foo\ntype A',
        '# Foo\n# bar\ntype A',
        '#Foo\n#   indented\n#\n# after blank\ntype A',
        '# Foo\n\ntype A',
        '# Foo\n"String"\ntype A',
        'type A {\n  a: String # trailing\n  b: String\n}',
        'type A {\n  # One\n  # Two\n  a: String\n  # Three\n  b(\n    # Arg\n    x: Int\n  ): Int\n}',
        '# Windows\r\n# line endings\r\ntype A',
        'type A',
      ];

      schemas.forEach((sdl) => {
        it(`gives the same descriptions for ${JSON.stringify(sdl)}`, () => {
          const nodes = [];
          const collect = (node) => {
            nodes.push(node);
            ['fields', 'arguments', 'values'].forEach((key) =>
              (node[key] || []).forEach(collect)
            );
          };
          parse(sdl).definitions.forEach(collect);

          nodes.forEach((node) => {
            assert.strictEqual(
              getDescription(node, on),
              legacyGetDescription(node, on)
            );
          });
        });
      });
    }
  );
});
