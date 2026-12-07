'use strict';

const Sorting = (() => {
  function* operations(values, algorithm) {
    const a = values.slice();
    function* compare(i, j, left = a[i], right = a[j]) {
      yield { kind: 'compare', indices: [i, j] };
      return left - right;
    }
    function* swap(i, j) {
      [a[i], a[j]] = [a[j], a[i]];
      yield { kind: 'swap', indices: [i, j] };
    }
    function* merge(start, end) {
      if (end - start < 2) return;
      const mid = (start + end) >> 1;
      yield* merge(start, mid);
      yield* merge(mid, end);
      const left = a.slice(start, mid);
      const right = a.slice(mid, end);
      let i = 0, j = 0;
      for (let k = start; k < end; k++) {
        const takeLeft = j === right.length ||
          (i < left.length && (yield* compare(start + i, mid + j, left[i], right[j])) <= 0);
        const value = takeLeft ? left[i++] : right[j++];
        a[k] = value;
        yield { kind: 'write', indices: [k], value };
      }
    }
    function* sift(parent, length) {
      while (parent * 2 + 1 < length) {
        let child = parent * 2 + 1;
        if (child + 1 < length && (yield* compare(child, child + 1)) < 0) child++;
        if ((yield* compare(parent, child)) >= 0) return;
        yield* swap(parent, child);
        parent = child;
      }
    }
    switch (algorithm) {
      case 'insertion':
        for (let i = 1; i < a.length; i++) {
          for (let j = i; j > 0 && (yield* compare(j - 1, j)) > 0; j--) yield* swap(j - 1, j);
        }
        break;
      case 'bubble':
        for (let end = a.length - 1; end > 0; end--) {
          let changed = false;
          for (let i = 0; i < end; i++) {
            if ((yield* compare(i, i + 1)) <= 0) continue;
            yield* swap(i, i + 1);
            changed = true;
          }
          if (!changed) break;
        }
        break;
      case 'heap':
        for (let i = (a.length >> 1) - 1; i >= 0; i--) yield* sift(i, a.length);
        for (let end = a.length - 1; end > 0; end--) {
          yield* swap(0, end);
          yield* sift(0, end);
        }
        break;
      case 'merge':
        yield* merge(0, a.length);
        break;
      default:
        throw new RangeError('Unknown sorting algorithm');
    }
  }

  function shuffled(length) {
    const values = Array.from({ length }, (_, index) => index);
    for (let i = length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [values[i], values[j]] = [values[j], values[i]];
    }
    return values;
  }

  function apply(values, operation) {
    const [i, j] = operation.indices;
    if (operation.kind === 'swap') [values[i], values[j]] = [values[j], values[i]];
    if (operation.kind === 'write') values[i] = operation.value;
  }

  return { operations, shuffled, apply };
})();
