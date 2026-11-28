/** Serializes async work so read-modify-write steps cannot interleave. */
export function createMutationQueue() {
  let tail: Promise<unknown> = Promise.resolve();

  return function enqueue<T>(work: () => Promise<T>): Promise<T> {
    const next = tail.then(work, work);
    tail = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  };
}
