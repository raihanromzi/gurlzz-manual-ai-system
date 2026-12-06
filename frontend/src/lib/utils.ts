import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Joins class names and resolves Tailwind conflicts. Used by every shadcn component. */
export function cn(...inputs: ClassValue[]) {
	return twMerge(clsx(inputs));
}

/** Props helper used by shadcn components to forward a bindable element reference. */
export type WithElementRef<T, U extends HTMLElement = HTMLElement> = T & { ref?: U | null };
