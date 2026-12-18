/**
 * Copies the methods of each feature class onto the target class's prototype, so the target behaves as if the
 * methods had been written in it. Pair it with an interface declaration that extends the feature classes, so
 * TypeScript knows about the copied methods.
 *
 * A name defined twice (on the target, or in two features) is a mistake, and is reported at start-up.
 */
export function applyFeatures(target: Function, features: Function[]): void {
  for (const feature of features) {
    for (const name of Object.getOwnPropertyNames(feature.prototype)) {
      if (name === 'constructor') continue;
      if (Object.prototype.hasOwnProperty.call(target.prototype, name)) {
        throw new Error(`${feature.name}.${name} is already defined on ${target.name}`);
      }
      Object.defineProperty(target.prototype, name, Object.getOwnPropertyDescriptor(feature.prototype, name)!);
    }
  }
}
