import assert from 'assert';
import { version } from 'graphql';
import { DeprecationsHaveNotExpired } from '../../src/rules/deprecations_have_not_expired';
import { validateSchemaDefinition } from '../../src/validator';
import { Configuration } from '../../src/configuration';
import { Schema } from '../../src/schema';

const RULE = 'deprecations-have-not-expired';

// `@deprecated` on arguments and input fields needs graphql 15.5 or newer.
const [major, minor] = version.split('.').map(Number);
const itWithDeprecatedArguments =
  major > 15 || (major === 15 && minor >= 5) ? it : it.skip;

describe('DeprecationsHaveNotExpired rule', () => {
  const realNow = Date.now;

  beforeEach(() => {
    // "Today" is 2025-06-15 for every test.
    Date.now = () => Date.UTC(2025, 5, 15, 12, 30);
  });

  afterEach(() => {
    Date.now = realNow;
  });

  const lint = (sdl, options = {}) => {
    const schema = new Schema(
      `${sdl}\n"Root." type Query { "Field." a: String }`,
      null
    );
    const configuration = new Configuration(schema, {
      rulesOptions: { [RULE]: options },
    });

    return validateSchemaDefinition(
      schema,
      [DeprecationsHaveNotExpired],
      configuration
    ).map((error) => error.message);
  };

  describe('removal dates in the deprecation reason', () => {
    it('reports a field whose removal date has passed', () => {
      assert.deepEqual(
        lint(`
          type A {
            old: String @deprecated(reason: "Use new. Will be removed on 2025-03-01.")
          }
        `),
        [
          'The field `A.old` is deprecated and was due to be removed on 2025-03-01, 106 days ago. Remove it.',
        ]
      );
    });

    it('reports enum values and interface fields', () => {
      assert.deepEqual(
        lint(`
          enum E { OLD @deprecated(reason: "Sunset: 2025-06-14") NEW }
          interface I { old: String @deprecated(reason: "Removal date: 2025-06-01") }
        `),
        [
          'The enum value `E.OLD` is deprecated and was due to be removed on 2025-06-14, 1 day ago. Remove it.',
          'The field `I.old` is deprecated and was due to be removed on 2025-06-01, 14 days ago. Remove it.',
        ]
      );
    });

    it('reports a removal date that is today', () => {
      assert.deepEqual(
        lint(
          `type A { old: String @deprecated(reason: "Removal 2025-06-15") }`
        ),
        [
          'The field `A.old` is deprecated and is due to be removed today (2025-06-15). Remove it.',
        ]
      );
    });

    it('passes when the removal date is in the future', () => {
      assert.deepEqual(
        lint(
          `type A { old: String @deprecated(reason: "Removal 2025-06-16") }`
        ),
        []
      );
    });

    it('passes deprecations without a date', () => {
      assert.deepEqual(
        lint(`
          type A {
            a: String @deprecated(reason: "Use b.")
            b: String @deprecated
            c: String
          }
        `),
        []
      );
    });

    it('does not mistake a date that is not a removal date for one', () => {
      assert.deepEqual(
        lint(
          `type A { old: String @deprecated(reason: "Replaced on 2020-01-01 by b.") }`
        ),
        []
      );
    });

    it('reports an impossible date', () => {
      assert.deepEqual(
        lint(
          `type A { old: String @deprecated(reason: "Removed on 2025-02-30") }`
        ),
        [
          'The field `A.old` is deprecated with an invalid removal date `2025-02-30`. Use a real date in the form YYYY-MM-DD.',
        ]
      );
    });

    itWithDeprecatedArguments(
      'reports deprecated arguments and input fields',
      () => {
        assert.deepEqual(
          lint(`
          type A {
            f(old: Int @deprecated(reason: "Removal 2025-01-01")): String
          }
          input I { old: Int @deprecated(reason: "Removal 2025-02-01") }
        `),
          [
            'The argument `A.f(old:)` is deprecated and was due to be removed on 2025-01-01, 165 days ago. Remove it.',
            'The input field `I.old` is deprecated and was due to be removed on 2025-02-01, 134 days ago. Remove it.',
          ]
        );
      }
    );
  });

  describe('removal dates in comments', () => {
    const due = (name, date, days) =>
      `The field \`${name}\` is deprecated and was due to be removed on ${date}, ${days} days ago. Remove it.`;

    it('reports a comment directly above the field', () => {
      assert.deepEqual(
        lint(`
          type A {
            # Removal date: 2025-03-01
            old: String @deprecated(reason: "Use new.")
          }
        `),
        [due('A.old', '2025-03-01', 106)]
      );
    });

    it('accepts the same wording as the deprecation reason', () => {
      [
        '# Will be removed on 2025-03-01.',
        '# Remove by 2025-03-01 once the apps are updated',
        '# Sunset: 2025-03-01',
        '# Available until 2025-03-01',
        '#removal 2025-03-01',
      ].forEach((comment) => {
        assert.deepEqual(
          lint(`
            type A {
              ${comment}
              old: String @deprecated(reason: "Use new.")
            }
          `),
          [due('A.old', '2025-03-01', 106)],
          comment
        );
      });
    });

    it('reports a comment at the end of the line', () => {
      assert.deepEqual(
        lint(`
          type A {
            old: String @deprecated(reason: "Use new.") # Removal date: 2025-03-01
          }
        `),
        [due('A.old', '2025-03-01', 106)]
      );
    });

    it('reports a comment spread over several lines', () => {
      assert.deepEqual(
        lint(`
          type A {
            # Used by the old mobile apps.
            # Removal date: 2025-03-01
            old: String @deprecated(reason: "Use new.")
          }
        `),
        [due('A.old', '2025-03-01', 106)]
      );
    });

    it('reports a comment between the description and the name', () => {
      assert.deepEqual(
        lint(`
          type A {
            "Old field."
            # Removal date: 2025-03-01
            old: String @deprecated(reason: "Use new.")
          }
        `),
        [due('A.old', '2025-03-01', 106)]
      );
    });

    it('reports enum values', () => {
      assert.deepEqual(
        lint(`
          enum E {
            # Sunset: 2025-06-14
            OLD @deprecated(reason: "Use NEW.")
            NEW
          }
        `),
        [
          'The enum value `E.OLD` is deprecated and was due to be removed on 2025-06-14, 1 day ago. Remove it.',
        ]
      );
    });

    it('passes a comment with a future date', () => {
      assert.deepEqual(
        lint(`
          type A {
            # Removal date: 2999-01-01
            old: String @deprecated(reason: "Use new.")
          }
        `),
        []
      );
    });

    it('ignores a comment separated from the field by a blank line', () => {
      assert.deepEqual(
        lint(`
          type A {
            # Removal date: 2025-03-01

            old: String @deprecated(reason: "Use new.")
          }
        `),
        []
      );
    });

    it('ignores a date in a comment on a field that is not deprecated', () => {
      assert.deepEqual(
        lint(`
          type A {
            # Removal date: 2020-01-01
            plain: String
          }
        `),
        []
      );
    });

    it("ignores the previous field's trailing comment", () => {
      assert.deepEqual(
        lint(`
          type A {
            plain: String # Removal date: 2020-01-01
            old: String @deprecated(reason: "Use new.")
          }
        `),
        []
      );
    });

    it('ignores a comment with a date that is not a removal date', () => {
      assert.deepEqual(
        lint(`
          type A {
            # Added on 2020-01-01
            old: String @deprecated(reason: "Use new.")
          }
        `),
        []
      );
    });

    it('reports an impossible date in a comment', () => {
      assert.deepEqual(
        lint(`
          type A {
            # Removal date: 2025-02-30
            old: String @deprecated(reason: "Use new.")
          }
        `),
        [
          'The field `A.old` is deprecated with an invalid removal date `2025-02-30`. Use a real date in the form YYYY-MM-DD.',
        ]
      );
    });

    it('uses the earliest date when the reason and a comment both have one', () => {
      assert.deepEqual(
        lint(`
          type A {
            # Removal date: 2025-05-01
            old: String @deprecated(reason: "Removal 2999-01-01")
          }
        `),
        [due('A.old', '2025-05-01', 45)]
      );
    });

    it('does not mind inline configuration comments', () => {
      assert.deepEqual(
        lint(`
          type A {
            # lint-disable-line fields-have-descriptions
            old: String @deprecated(reason: "Use new.")
          }
        `),
        []
      );
    });

    itWithDeprecatedArguments(
      'reports deprecated arguments and input fields',
      () => {
        assert.deepEqual(
          lint(`
          type A {
            f(
              # Removal date: 2025-01-01
              old: Int @deprecated(reason: "Use new.")
            ): String
          }
          input I {
            # Removal date: 2025-02-01
            old: Int @deprecated(reason: "Use new.")
          }
        `),
          [
            'The argument `A.f(old:)` is deprecated and was due to be removed on 2025-01-01, 165 days ago. Remove it.',
            'The input field `I.old` is deprecated and was due to be removed on 2025-02-01, 134 days ago. Remove it.',
          ]
        );
      }
    );
  });

  describe('referenceDate option', () => {
    const sdl = `
      type A {
        soon: String @deprecated(reason: "Removal 2025-06-25")
        later: String @deprecated(reason: "Removal 2025-09-01")
      }
    `;

    it('is today by default', () => {
      assert.deepEqual(lint(sdl), []);
    });

    it('can be a fixed date', () => {
      assert.deepEqual(lint(sdl, { referenceDate: '2025-07-01' }), [
        'The field `A.soon` is deprecated and is due to be removed on 2025-06-25, in 10 days.',
      ]);
    });

    it('can look ahead, to warn before a deprecation expires', () => {
      assert.deepEqual(lint(sdl, { referenceDate: '+14 days' }), [
        'The field `A.soon` is deprecated and is due to be removed on 2025-06-25, in 10 days.',
      ]);
      assert.deepEqual(lint(sdl, { referenceDate: '+9 days' }), []);
      assert.deepEqual(lint(sdl, { referenceDate: '+90 days' }), [
        'The field `A.soon` is deprecated and is due to be removed on 2025-06-25, in 10 days.',
        'The field `A.later` is deprecated and is due to be removed on 2025-09-01, in 78 days.',
      ]);
    });

    it('says "in 1 day" in the singular', () => {
      assert.deepEqual(
        lint(
          `type A { old: String @deprecated(reason: "Removal 2025-06-16") }`,
          {
            referenceDate: '+1 day',
          }
        ),
        [
          'The field `A.old` is deprecated and is due to be removed on 2025-06-16, in 1 day.',
        ]
      );
    });
  });

  describe('requireDate option', () => {
    const sdl = `
      type A {
        dated: String @deprecated(reason: "Removal 2999-01-01")
        undated: String @deprecated(reason: "Use dated.")
        bare: String @deprecated
        fine: String
      }
    `;

    it('is off by default', () => {
      assert.deepEqual(lint(sdl), []);
    });

    it('reports deprecations that have no removal date', () => {
      assert.deepEqual(lint(sdl, { requireDate: true }), [
        'The field `A.undated` is deprecated but has no removal date. Add one to the deprecation reason, for example `reason: "Use another field. Removal date: 2025-06-15"`.',
        'The field `A.bare` is deprecated but has no removal date. Add one to the deprecation reason, for example `reason: "Use another field. Removal date: 2025-06-15"`.',
      ]);
    });

    it('accepts a date from a comment', () => {
      assert.deepEqual(
        lint(
          `
          type A {
            # Removal date: 2999-01-01
            old: String @deprecated(reason: "Use new.")
          }
        `,
          { requireDate: true }
        ),
        []
      );
    });
  });

  describe('Configuration#validate', () => {
    const validate = (rulesOptions) =>
      new Configuration(new Schema('type Query { a: String }', null), {
        rulesOptions,
      }).validate();

    it('accepts valid referenceDate options', () => {
      ['2025-01-31', '+14 days', 'today', 'now+7d'].forEach((referenceDate) => {
        assert.deepEqual(validate({ [RULE]: { referenceDate } }), []);
      });
    });

    it('accepts no options at all', () => {
      assert.deepEqual(validate({}), []);
      assert.deepEqual(validate({ [RULE]: {} }), []);
    });

    it('errors on an unusable referenceDate', () => {
      const issues = validate({ [RULE]: { referenceDate: 'next tuesday' } });

      assert.equal(issues.length, 1);
      assert.equal(issues[0].type, 'error');
      assert.equal(issues[0].field, 'rules-options');
      assert(issues[0].message.includes('"next tuesday"'), issues[0].message);
    });
  });
});
