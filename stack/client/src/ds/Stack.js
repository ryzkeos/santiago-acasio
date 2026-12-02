import { ListNode } from './ListNode.js';

export class StackUnderflowError extends Error {
  constructor(message = 'Stack is empty') {
    super(message);
    this.name = 'StackUnderflowError';
  }
}

// LIFO stack on a singly linked list. The only way in or out is the top.
export class Stack {
  #top = null;
  #size = 0;

  // O(1): the new node becomes the top.
  push(item) {
    this.#top = new ListNode(item, this.#top);
    this.#size += 1;
  }

  // O(1): removes and returns the top item.
  pop() {
    if (this.#top === null) throw new StackUnderflowError();
    const { data } = this.#top;
    this.#top = this.#top.next;
    this.#size -= 1;
    return data;
  }

  // O(1): returns the top item without removing it.
  peek() {
    if (this.#top === null) throw new StackUnderflowError();
    return this.#top.data;
  }

  isEmpty() {
    return this.#size === 0;
  }

  size() {
    return this.#size;
  }

  // O(n): items from top to bottom, for display only. Does not change the stack.
  toArray() {
    const items = [];
    for (let node = this.#top; node !== null; node = node.next) items.push(node.data);
    return items;
  }
}
