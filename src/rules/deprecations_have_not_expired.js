import { ValidationError } from '../validation_error';
import { getAttachedComments } from '../util/node_comments';
import {
  findRemovalDate,
  resolveReferenceDate,
  startOfDay,
  daysBetween,
  formatDate,
} from '../util/deprecation_dates';

// Not exported: every export of a rule file is treated as a rule.
const RULE_KEY = 'deprecations-have-not-expired';

// Reports deprecated definitions whose removal date has passed (or is coming
// up), so that they actually get removed. See issue #4.
//
// The removal date is taken from either:
//
//  - the deprecation reason, when a date follows a word like "removed",
//    "removal", "sunset" or "until":
//
//      oldField: String @deprecated(reason: "Use newField. Removal date: 2025-03-01")
//
//  - a comment next to the deprecated definition, directly above it (or
//    between its description and its name), or at the end of its line, with
//    the same wording:
//
//      # Removal date: 2025-03-01
//      oldField: String @deprecated(reason: "Use newField.")
//
// Options (`rulesOptions`):
//
//   referenceDate  What to compare against: today (default), a fixed
//                  YYYY-MM-DD date, or a look-ahead such as "+14 days".
//   requireDate    Also report deprecations that have no removal date.
export function DeprecationsHaveNotExpired(configuration, context) {
  const options = configuration.getRulesOptions()[RULE_KEY] || {};
  const today = startOfDay(Date.now());
  const reference =
    resolveReferenceDate(options.referenceDate, today).date || today;
  const requireDate = options.requireDate === true;

  const check = (node, ancestors, describe) => {
    const deprecatedDirective = getDeprecatedDirective(node);
    if (!deprecatedDirective) {
      return;
    }

    const name = describe(node, ancestors);
    const candidates = findRemovalDates(node, deprecatedDirective);

    const invalid = candidates.find((candidate) => candidate.date === null);
    if (invalid) {
      context.reportError(
        new ValidationError(
          RULE_KEY,
          `${name} is deprecated with an invalid removal date \`${invalid.raw}\`. Use a real date in the form YYYY-MM-DD.`,
          [deprecatedDirective]
        )
      );
      return;
    }

    if (candidates.length === 0) {
      if (requireDate) {
        context.reportError(
          new ValidationError(
            RULE_KEY,
            `${name} is deprecated but has no removal date. Add one to the deprecation reason, for example \`reason: "Use another field. Removal date: ${formatDate(
              today
            )}"\`.`,
            [deprecatedDirective]
          )
        );
      }
      return;
    }

    const earliest = candidates.reduce((a, b) => (b.date < a.date ? b : a));

    if (earliest.date.getTime() > reference.getTime()) {
      return;
    }

    context.reportError(
      new ValidationError(RULE_KEY, `${name} ${describeDue(earliest, today)}`, [
        deprecatedDirective,
      ])
    );
  };

  return {
    FieldDefinition(node, key, parent, path, ancestors) {
      check(node, ancestors, (n, a) => {
        const parentName = lastNode(a).name.value;
        return `The field \`${parentName}.${n.name.value}\``;
      });
    },

    EnumValueDefinition(node, key, parent, path, ancestors) {
      check(node, ancestors, (n, a) => {
        const parentName = lastNode(a).name.value;
        return `The enum value \`${parentName}.${n.name.value}\``;
      });
    },

    InputValueDefinition(node, key, parent, path, ancestors) {
      check(node, ancestors, (n, a) => {
        const nodes = a.filter((ancestor) => !Array.isArray(ancestor));
        const owner = nodes[nodes.length - 1];

        if (owner.kind === 'FieldDefinition') {
          const type = nodes[nodes.length - 2];
          return `The argument \`${type.name.value}.${owner.name.value}(${n.name.value}:)\``;
        }

        return `The input field \`${owner.name.value}.${n.name.value}\``;
      });
    },
  };
}

function lastNode(ancestors) {
  const nodes = ancestors.filter((ancestor) => !Array.isArray(ancestor));
  return nodes[nodes.length - 1];
}

function describeDue(candidate, today) {
  const date = formatDate(candidate.date);
  const days = daysBetween(today, candidate.date);

  if (days < 0) {
    return `is deprecated and was due to be removed on ${date}, ${-days} day${
      days === -1 ? '' : 's'
    } ago. Remove it.`;
  }

  if (days === 0) {
    return `is deprecated and is due to be removed today (${date}). Remove it.`;
  }

  return `is deprecated and is due to be removed on ${date}, in ${days} day${
    days === 1 ? '' : 's'
  }.`;
}

// Every removal date found for the node, from its deprecation reason and from
// the comments attached to it.
function findRemovalDates(node, deprecatedDirective) {
  const dates = [];

  const reason = getReasonText(deprecatedDirective);
  const fromReason = reason === null ? null : findRemovalDate(reason);
  if (fromReason) {
    dates.push(fromReason);
  }

  getAttachedComments(node).forEach((comment) => {
    const fromComment = findRemovalDate(comment);
    if (fromComment) {
      dates.push(fromComment);
    }
  });

  return dates;
}

function getDeprecatedDirective(node) {
  return (node.directives || []).find(
    (directive) => directive.name.value === 'deprecated'
  );
}

function getReasonText(deprecatedDirective) {
  const reason = (deprecatedDirective.arguments || []).find(
    (arg) => arg.name.value === 'reason'
  );

  return reason && reason.value.kind === 'StringValue'
    ? reason.value.value
    : null;
}
