import { describe, it, expect } from 'vitest';
import { Queue, Node } from '../src/ds/Queue.js';

describe('Node', () => {
  it('holds a value and starts with next = null', () => {
    const node = new Node('A');
    expect(node.value).toBe('A');
    expect(node.next).toBeNull();
  });
});

describe('Queue', () => {
  it('starts empty: size 0, peek and dequeue return null', () => {
    const q = new Queue();
    expect(q.size()).toBe(0);
    expect(q.isEmpty()).toBe(true);
    expect(q.peek()).toBeNull();
    expect(q.dequeue()).toBeNull();
  });

  it('enqueue returns the new size', () => {
    const q = new Queue();
    expect(q.enqueue('A')).toBe(1);
    expect(q.enqueue('B')).toBe(2);
    expect(q.enqueue('C')).toBe(3);
  });

  it('dequeues in FIFO order', () => {
    const q = new Queue();
    q.enqueue('A');
    q.enqueue('B');
    q.enqueue('C');
    expect(q.dequeue()).toBe('A');
    expect(q.dequeue()).toBe('B');
    expect(q.dequeue()).toBe('C');
    expect(q.dequeue()).toBeNull();
  });

  it('peek returns the front without removing it', () => {
    const q = new Queue();
    q.enqueue('A');
    q.enqueue('B');
    expect(q.peek()).toBe('A');
    expect(q.peek()).toBe('A');
    expect(q.size()).toBe(2);
  });

  it('keeps size correct through mixed operations', () => {
    const q = new Queue();
    q.enqueue(1);
    q.enqueue(2);
    q.dequeue();
    q.enqueue(3);
    q.peek();
    expect(q.size()).toBe(2);
    q.dequeue();
    q.dequeue();
    q.dequeue(); // dequeue on empty must not go negative
    expect(q.size()).toBe(0);
    expect(q.isEmpty()).toBe(true);
  });

  it('works again after being emptied (tail is reset)', () => {
    const q = new Queue();
    q.enqueue('A');
    q.enqueue('B');
    q.dequeue();
    q.dequeue();
    q.enqueue('C');
    q.enqueue('D');
    expect(q.toArray()).toEqual(['C', 'D']);
    expect(q.dequeue()).toBe('C');
    expect(q.dequeue()).toBe('D');
  });

  it('keeps head and tail correct when enqueueing after a single-element dequeue', () => {
    const q = new Queue();
    q.enqueue('only');
    expect(q.dequeue()).toBe('only');
    q.enqueue('X');
    expect(q.peek()).toBe('X');
    expect(q.size()).toBe(1);
    q.enqueue('Y');
    expect(q.toArray()).toEqual(['X', 'Y']);
  });

  it('toArray returns front-to-rear order without mutating the queue', () => {
    const q = Queue.from(['A', 'B', 'C']);
    expect(q.toArray()).toEqual(['A', 'B', 'C']);
    expect(q.size()).toBe(3);
    expect(q.peek()).toBe('A');
  });

  it('traverse passes each value with its index', () => {
    const q = Queue.from(['A', 'B', 'C']);
    const seen = [];
    q.traverse((value, index) => seen.push([value, index]));
    expect(seen).toEqual([['A', 0], ['B', 1], ['C', 2]]);
  });

  it('spreads in front-to-rear order', () => {
    const q = new Queue();
    q.enqueue(1);
    q.enqueue(2);
    q.enqueue(3);
    expect([...q]).toEqual([1, 2, 3]);
  });

  it('Queue.from preserves order', () => {
    const q = Queue.from([1, 2, 3]);
    expect(q.size()).toBe(3);
    expect(q.dequeue()).toBe(1);
    expect(q.dequeue()).toBe(2);
    expect(q.dequeue()).toBe(3);
  });

  it('keeps FIFO order across 1,000 interleaved enqueues and dequeues', () => {
    const q = new Queue();
    let nextIn = 0;
    let nextOut = 0;
    for (let i = 0; i < 1000; i++) {
      q.enqueue(nextIn++);
      if (i % 3 === 2) {
        expect(q.dequeue()).toBe(nextOut++);
      }
    }
    while (!q.isEmpty()) {
      expect(q.dequeue()).toBe(nextOut++);
    }
    expect(nextOut).toBe(1000);
  });

  it('stores objects by reference', () => {
    const order = { id: 7, status: 'ON_PROCESS' };
    const q = new Queue();
    q.enqueue(order);
    expect(q.peek()).toBe(order);
    expect(q.dequeue()).toBe(order);
  });
});
