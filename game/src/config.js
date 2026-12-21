// Tunable constants for The Clockmaker's Last Hour: tile size, room layout, clock budget and
// the speeds the world moves at. Kept in one place so the balance reads as a table, not code.
export const TILE = 48;
export const ROOM_W = 20;            // tiles per room, x
export const ROOM_H = 13;            // tiles per room, y
export const STEP = 1 / 60;          // fixed simulation step (s)
export const CLOCK_SECONDS = 60 * 60; // the clockmaker's hour
export const WALK_SPEED = 4.2;       // tiles per second
export const INTERACT_RANGE = 1.45;  // tiles, from player centre to prop anchor
export const UV_RANGE = 3.6;         // tiles at which hidden ink resolves under the UV lamp
export const SAFE_CODE = '2581';     // the year the workshop opened, in invisible ink
export const BEST_KEY = 'clockmaker.best'; // localStorage: fastest escape, in seconds remaining
