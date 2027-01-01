/**
 * Single source of truth for the product's display name.
 * Swap this (or set APP_NAME where the code runs) to rename the product without
 * touching business logic elsewhere.
 */
export const APP_NAME = process.env.APP_NAME ?? "Mensaju";
