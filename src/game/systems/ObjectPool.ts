export interface Poolable {
  active: boolean;
  reset(...args: unknown[]): void;
  deactivate(): void;
}

export class ObjectPool<T extends Poolable> {
  private readonly items: T[] = [];
  private readonly maxSize: number;
  private readonly factory: () => T;

  constructor(factory: () => T, initialSize: number, maxSize: number) {
    this.factory = factory;
    this.maxSize = maxSize;
    const count = Math.min(initialSize, maxSize);
    for (let i = 0; i < count; i++) {
      const item = this.factory();
      item.deactivate();
      this.items.push(item);
    }
  }

  public acquire(...args: unknown[]): T | null {
    for (let i = 0; i < this.items.length; i++) {
      const item = this.items[i];
      if (!item.active) {
        item.reset(...args);
        item.active = true;
        return item;
      }
    }

    if (this.items.length < this.maxSize) {
      const created = this.factory();
      created.reset(...args);
      created.active = true;
      this.items.push(created);
      return created;
    }

    return null;
  }

  public getActiveItems(): readonly T[] {
    return this.items.filter((item) => item.active);
  }

  public forEachActive(fn: (item: T) => void): void {
    for (let i = 0; i < this.items.length; i++) {
      if (this.items[i].active) {
        fn(this.items[i]);
      }
    }
  }

  public releaseAll(): void {
    for (let i = 0; i < this.items.length; i++) {
      if (this.items[i].active) {
        this.items[i].deactivate();
      }
    }
  }
}
