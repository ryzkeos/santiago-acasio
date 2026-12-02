import { Stack } from '../ds/Stack.js';

// Name shown in visualizer steps: comics have a title, genres/categories a name, admins a username.
const labelOf = (item) => item.title ?? item.name ?? item.username ?? `#${item.id}`;

// Rebuild a stack from rows stored bottom first (stack_position ascending).
export function buildStack(itemsBottomFirst = []) {
  const stack = new Stack();
  for (const item of itemsBottomFirst) stack.push(item);
  return stack;
}

// Pop items onto a temp stack until the target is on top (or the stack runs out).
// Returns the temp stack and the steps taken so far.
function digTo(stack, id) {
  const temp = new Stack();
  const steps = [];
  while (!stack.isEmpty() && stack.peek().id !== id) {
    const item = stack.pop();
    temp.push(item);
    steps.push({ op: 'pop', item, from: 'main', to: 'temp', text: `pop ${labelOf(item)} → temp` });
  }
  return { temp, steps };
}

// Push everything from temp back onto the main stack, restoring the original order.
function restore(stack, temp, steps) {
  while (!temp.isEmpty()) {
    const item = temp.pop();
    stack.push(item);
    steps.push({ op: 'push', item, from: 'temp', to: 'main', text: `push ${labelOf(item)} ← temp` });
  }
}

// Remove the item with this id from anywhere in the stack using only pop/push.
// Returns { removed, steps }; removed is null when the id isn't found (stack unchanged).
export function removeById(stack, id) {
  const { temp, steps } = digTo(stack, id);
  let removed = null;
  if (!stack.isEmpty()) {
    removed = stack.pop();
    steps.push({ op: 'remove', item: removed, from: 'main', to: null, text: `pop ${labelOf(removed)} → removed` });
  }
  restore(stack, temp, steps);
  return { removed, steps };
}

// Change the item with this id in place; it keeps its position and its id.
// Returns { updated, steps }; updated is null when the id isn't found (stack unchanged).
export function updateById(stack, id, changes) {
  const { temp, steps } = digTo(stack, id);
  let updated = null;
  if (!stack.isEmpty()) {
    const original = stack.pop();
    updated = { ...original, ...changes, id: original.id };
    stack.push(updated);
    steps.push({ op: 'update', item: updated, from: 'main', to: 'main', text: `pop ${labelOf(original)}, edit, push back` });
  }
  restore(stack, temp, steps);
  return { updated, steps };
}

// Items that match, top of stack first.
export function findAll(stack, predicate = () => true) {
  return stack.toArray().filter(predicate);
}
