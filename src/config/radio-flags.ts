/**
 * Site-level player gate constants. Separate file so the gate script inlines only these few hundred bytes instead of
 * stuffing the entire radio data (including stream URLs) into every page's HTML; gate budget ≤0.5KB gz.
 */

/** `armed` = load only after play pressed; `always` = render collapsible pill on every page (affects site-wide baseline). */
export const radioPersistMode: "armed" | "always" = "armed";

/** arm flag in localStorage; cleared when player closes. */
export const radioArmedKey = "dogeared-radio-armed";

/** No proactive audio request on first screen. */
export const radioPreload = "none";
