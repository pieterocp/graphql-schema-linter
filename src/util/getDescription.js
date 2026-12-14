// Returns the description of an SDL definition node.
//
// A description is normally a string written before the definition:
//
//   "Description"
//   type A
//
// With the `commentDescriptions` option, a block of `#` comments directly above
// a definition is its description when there is no string:
//
//   # Description
//   type A
//
// graphql v15 can do this itself (`getDescription` in `graphql/utilities/extendSchema`),
// but graphql v16 removed support for comment descriptions. We implement it
// here instead, so it behaves the same whichever version is installed. This is
// a port of the graphql v15 implementation (MIT licensed, graphql-js).
export function getDescription(node, options) {
  if (node.description) {
    return node.description.value;
  }

  if (options?.commentDescriptions === true) {
    const rawValue = getLeadingCommentBlock(node);

    if (rawValue !== undefined) {
      return dedentBlockStringValue('\n' + rawValue);
    }
  }
}

// The comment lines immediately above the node. They only count if every one of
// them is on its own line, with no blank line in between, and not at the end of
// the line of whatever precedes it.
function getLeadingCommentBlock(node) {
  const loc = node.loc;

  if (!loc) {
    return;
  }

  const comments = [];
  let token = loc.startToken.prev;

  while (
    token != null &&
    token.kind === 'Comment' &&
    token.next &&
    token.prev &&
    token.line + 1 === token.next.line &&
    token.line !== token.prev.line
  ) {
    comments.push(String(token.value));
    token = token.prev;
  }

  return comments.length > 0 ? comments.reverse().join('\n') : undefined;
}

// Removes the indentation common to all lines but the first, and leading and
// trailing blank lines, like a block string.
function dedentBlockStringValue(rawString) {
  const lines = rawString.split(/\r\n|[\n\r]/g);

  const commonIndent = getBlockStringIndentation(lines);

  if (commonIndent !== 0) {
    for (let i = 1; i < lines.length; i++) {
      lines[i] = lines[i].slice(commonIndent);
    }
  }

  while (lines.length > 0 && isBlank(lines[0])) {
    lines.shift();
  }

  while (lines.length > 0 && isBlank(lines[lines.length - 1])) {
    lines.pop();
  }

  return lines.join('\n');
}

function getBlockStringIndentation(lines) {
  let commonIndent = null;

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    const indent = leadingWhitespace(line);

    if (indent === line.length) {
      continue; // skip empty lines
    }

    if (commonIndent === null || indent < commonIndent) {
      commonIndent = indent;

      if (commonIndent === 0) {
        break;
      }
    }
  }

  return commonIndent === null ? 0 : commonIndent;
}

function leadingWhitespace(str) {
  let i = 0;
  while (i < str.length && (str[i] === ' ' || str[i] === '\t')) {
    i++;
  }
  return i;
}

function isBlank(str) {
  return leadingWhitespace(str) === str.length;
}
