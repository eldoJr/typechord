/**
 * Attributes that let a button open and close a popover with no JavaScript
 * (Invoker Commands). React's types do not know them yet, so they are spread in.
 */
export const invoker = (targetId: string) =>
  ({ commandfor: targetId, command: 'toggle-popover' }) as Record<string, string>
