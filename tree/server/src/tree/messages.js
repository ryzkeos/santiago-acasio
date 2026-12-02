export const MIN_NODES = 7;

export const MESSAGES = Object.freeze({
  FOUND: 'Character found.',
  NOT_FOUND: 'Character not found.',
  ADDED: 'Character added successfully.',
  DELETED: 'Character deleted successfully.',
  PATH: 'Path displayed successfully.',
  DUPLICATE_NAME: 'Character already exists.',
  HAS_CHILDREN: 'Cannot delete: the character has children.',
  MIN_NODES: 'Cannot delete: the tree must keep at least 7 nodes.',
  ROOT_PROTECTED: 'Cannot delete the root node.',
  NAME_REQUIRED: 'Please enter a character name.',
  PARENT_REQUIRED: 'Please enter a parent character.',
  INVALID_NAME: "Names must be 1–40 characters using letters, numbers, spaces, - ' .",
  INVALID_PROFILE: 'Relationship and first appearance can be up to 60 characters; bio up to 280.',
  UPDATED: 'Character updated successfully.',
  RELATED: 'Relationship found.',
  GROUP_CREATED: 'Group created successfully.',
  GROUP_NAME_REQUIRED: 'Please enter a group name.',
  GROUP_NAME_TAKEN: 'A group with this name already exists.',
  GROUP_TOO_SMALL: 'A new group needs at least 6 characters (7 nodes including the group).',
  GROUP_TOO_LARGE: 'A new group can start with at most 20 characters.',
  PARENT_NOT_EARLIER: 'Each parent must be the group or a character listed above it.',
  GROUP_NOT_FOUND: 'Group not found.',
  UNAUTHORIZED: 'Please log in to make changes.',
  FORBIDDEN: 'Only an admin can do this.',
  PROPOSED: 'Sent for admin approval.',
  APPROVED: 'Character approved and added.',
  REJECTED: 'Suggestion rejected.',
  PROPOSAL_NOT_FOUND: 'Suggestion not found.',
  INVALID_CREDENTIALS: 'Invalid username or password.',
  CREDENTIALS_REQUIRED: 'Please enter a username and password.',
  INVALID_USERNAME: 'Usernames are 3–20 letters, numbers or underscores.',
  WEAK_PASSWORD: 'Passwords need 8–72 characters.',
  USERNAME_TAKEN: 'That username is taken.',
  SIGNED_UP: 'Welcome, {username}.',
  LOGGED_IN: 'Logged in as {username}.',
  LOGGED_OUT: 'Logged out.',
  BAD_REQUEST: 'Invalid request.',
  INTERNAL: 'Something went wrong. Please try again.',
  TREE_UNAVAILABLE: 'The saved data is invalid. Run npm run seed:reset to reset it.',
  INVALID_TREE: 'The saved data is invalid. Run npm run seed:reset to reset it.',
});

export class TreeError extends Error {
  constructor(code, extra = {}) {
    super(MESSAGES[code]);
    this.code = code;
    Object.assign(this, extra);
  }
}
