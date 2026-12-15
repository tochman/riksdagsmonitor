/**
 * @module Types/HtmlHint
 * @description Ambient declaration for the one function the newsroom uses of
 * `htmlhint`, which points to no types of its own. It is a CommonJS package,
 * so Node gives everything it exports as the default export.
 */

declare module 'htmlhint' {
  /** One finding. */
  export interface Hint {
    type: 'error' | 'warning' | 'info';
    message: string;
    line: number;
  }

  const htmlhint: {
    HTMLHint: {
      /** Checks a whole page with the rules of an `.htmlhintrc`. */
      verify(html: string, rules: Readonly<Record<string, boolean>>): Hint[];
    };
  };
  export default htmlhint;
}
