/**
 * A single link in the queue's chain.
 * Exported only so tests can check it; callers should use Queue.
 */
export class Node {
  /**
   * @param {*} value - The item stored in this node.
   * Time O(1) · Space O(1)
   */
  constructor(value) {
    this.value = value;
    /** @type {Node|null} The node behind this one (toward the rear). */
    this.next = null;
  }
}

/**
 * FIFO queue built as a singly linked list with head and tail pointers.
 *
 *   head ─► [A|next] ─► [B|next] ─► [C|null] ◄─ tail
 *           front                    rear
 *
 * Items join at the tail and leave from the head, so both ends are O(1).
 * The fields are private so callers can't break the invariants:
 *   - size === 0  ⇔  head === null  ⇔  tail === null
 *   - tail.next === null whenever tail exists
 *   - with exactly one item, head === tail
 */
export class Queue {
  /** @type {Node|null} Front of the queue, the next item to leave. */
  #head = null;
  /** @type {Node|null} Rear of the queue, the most recent arrival. */
  #tail = null;
  /** @type {number} Item count, kept in a counter rather than counted. */
  #size = 0;

  /**
   * Adds a value at the rear of the queue.
   * Time O(1) · Space O(1)
   * @param {*} value - The item to add.
   * @returns {number} The new size of the queue.
   */
  enqueue(value) {
    const node = new Node(value);
    if (this.#tail === null) {
      this.#head = node;
    } else {
      this.#tail.next = node;
    }
    this.#tail = node;
    this.#size++;
    return this.#size;
  }

  /**
   * Removes the value at the front of the queue and returns it.
   * Time O(1) · Space O(1)
   * @returns {*} The front value, or null if the queue is empty.
   */
  dequeue() {
    if (this.#head === null) return null;
    const node = this.#head;
    this.#head = node.next;
    // Without this, tail would still point at the removed node after the last item leaves.
    if (this.#head === null) this.#tail = null;
    node.next = null;
    this.#size--;
    return node.value;
  }

  /**
   * Returns the value at the front without removing it.
   * Time O(1) · Space O(1)
   * @returns {*} The front value, or null if the queue is empty.
   */
  peek() {
    return this.#head === null ? null : this.#head.value;
  }

  /**
   * Tells whether the queue has no items.
   * Time O(1) · Space O(1)
   * @returns {boolean} True when size is 0.
   */
  isEmpty() {
    return this.#size === 0;
  }

  /**
   * Returns how many items are in the queue.
   * Time O(1) · Space O(1)
   * @returns {number} The item count.
   */
  size() {
    return this.#size;
  }

  /**
   * Walks from front to rear, calling fn for each value.
   * Time O(n) · Space O(1)
   * @param {(value: *, index: number) => void} fn - Called with each value and its position (0 = front).
   * @returns {void}
   */
  traverse(fn) {
    let current = this.#head;
    let index = 0;
    while (current !== null) {
      fn(current.value, index);
      current = current.next;
      index++;
    }
  }

  /**
   * Copies the values into a new array, front to rear. The queue is not changed.
   * Time O(n) · Space O(n)
   * @returns {Array<*>} The values in queue order.
   */
  toArray() {
    const result = [];
    this.traverse((value) => {
      result.push(value);
    });
    return result;
  }

  /**
   * Yields each value from front to rear, so the queue works with for...of and spread.
   * Time O(n) total · Space O(1)
   * @returns {Generator<*>} An iterator over the values.
   */
  *[Symbol.iterator]() {
    let current = this.#head;
    while (current !== null) {
      yield current.value;
      current = current.next;
    }
  }

  /**
   * Builds a queue by enqueuing each item in order. Used to rebuild the queues on startup.
   * Time O(n) · Space O(n)
   * @param {Iterable<*>} iterable - Items in front-to-rear order.
   * @returns {Queue} A new queue holding the items.
   */
  static from(iterable) {
    const queue = new Queue();
    for (const item of iterable) {
      queue.enqueue(item);
    }
    return queue;
  }
}
