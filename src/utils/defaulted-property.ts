import type { ComplexAttributeConverter, PropertyDeclaration, ReactiveElement } from "lit";
import { property } from "lit/decorators.js";

function defaultAttributeConverter<T extends string>(
  defaultValue: T,
): ComplexAttributeConverter<T> {
  return {
    fromAttribute: (value: string | null) => (value ?? defaultValue) as T,
    toAttribute: (value: T) => (value === defaultValue || value == null ? null : value),
  };
}

/**
 * Declares a reflected string property with a default value, written once. The default is never
 * written to the host, so a morph or re-render that strips attributes the server didn't render has
 * nothing to strip, and removing the attribute puts the property back to its default instead of
 * `null`. Other values reflect as usual. Declare the field with `declare` and no initializer:
 *
 * ```ts
 * @defaultedProperty("none")
 * declare selectmode: "multiple" | "single" | "none";
 * ```
 */
export function defaultedProperty<T extends string>(
  defaultValue: T,
  options: Omit<PropertyDeclaration, "converter" | "reflect"> = {},
) {
  return (prototype: ReactiveElement, name: string) => {
    property({
      type: String,
      ...options,
      reflect: true,
      converter: defaultAttributeConverter(defaultValue),
    })(prototype, name);

    const descriptor = Object.getOwnPropertyDescriptor(prototype, name);
    const get = descriptor?.get;

    if (!descriptor || !get) {
      return;
    }

    Object.defineProperty(prototype, name, {
      ...descriptor,
      get(this: ReactiveElement) {
        return get.call(this) ?? defaultValue;
      },
    });
  };
}
