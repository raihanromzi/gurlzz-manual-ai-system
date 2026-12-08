import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Joins class names and resolves Tailwind conflicts. Used by every shadcn component. */
export function cn(...inputs: ClassValue[]) {
	return twMerge(clsx(inputs));
}

/** Props helper used by shadcn components to forward a bindable element reference. */
export type WithElementRef<T, U extends HTMLElement = HTMLElement> = T & { ref?: U | null };

/** Removes the `child` prop from a component's props (shadcn-svelte helper). */
export type WithoutChild<T> = T extends { child?: unknown } ? Omit<T, 'child'> : T;

/** Removes the `children` prop from a component's props (shadcn-svelte helper). */
export type WithoutChildren<T> = T extends { children?: unknown } ? Omit<T, 'children'> : T;

/** Removes both `children` and `child` from a component's props (shadcn-svelte helper). */
export type WithoutChildrenOrChild<T> = WithoutChildren<WithoutChild<T>>;
