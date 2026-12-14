// The `#` comments attached to a definition node, found through the token
// chain that graphql-js keeps on the parsed document. Comment text is returned
// without the leading `#`.

// Comment lines directly above the node: no blank line in between, and not the
// tail of the line of whatever precedes them.
//
// For a node with a description, the node starts at the description, so the
// comments between the description and the name count too:
//
//   # Above the description
//   "Description"
//   # Between the description and the name
//   name: String
export function getLeadingComments(node) {
  const loc = node.loc;

  if (!loc) {
    return [];
  }

  const comments = getCommentsAbove(loc.startToken);

  if (node.description && node.name && node.name.loc) {
    return comments.concat(getCommentsAbove(node.name.loc.startToken));
  }

  return comments;
}

function getCommentsAbove(startToken) {
  const comments = [];
  let token = startToken.prev;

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

  return comments.reverse();
}

// The comment at the end of the line the node ends on, if there is one.
export function getTrailingComment(node) {
  const loc = node.loc;

  if (!loc) {
    return null;
  }

  const token = loc.endToken.next;

  if (token && token.kind === 'Comment' && token.line === loc.endToken.line) {
    return String(token.value);
  }

  return null;
}

export function getAttachedComments(node) {
  const comments = getLeadingComments(node);
  const trailing = getTrailingComment(node);

  return trailing === null ? comments : comments.concat(trailing);
}
