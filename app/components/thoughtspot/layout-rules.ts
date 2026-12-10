import type { CustomisationsInterface } from "@thoughtspot/visual-embed-sdk";

type LayoutRules = NonNullable<
  NonNullable<NonNullable<CustomisationsInterface["style"]>["customCSS"]>["rules_UNSTABLE"]
>;

/**
 * With enable2ColumnLayout, a Liveboard lays its tiles out in two columns at
 * 1024px and below, and every tile takes one column. An AI insight tile then
 * fills only half of its row and leaves the other column empty. These rules
 * stretch insight tiles across the whole row:
 *
 * - The width rules make the tile as wide as the row (the top level has 24px
 *   gutters, a group of tiles has 8px).
 * - The left rules move a tile that was placed in the right column back to the
 *   left edge. That column starts at half the container plus 8px at the top
 *   level (4px inside a group), so the tile is shifted left by the same amount.
 *   Tiles already in the left column (translate(24px, ...) or translate(8px,
 *   ...)) are left alone.
 *
 * The selectors are ThoughtSpot internals (grid container class names and the
 * data-insight-tile-styling attribute): recheck them after upgrading the SDK or
 * the cluster. The SDK types rules as flat selector maps, but the nested @media
 * block is applied as written, hence the cast.
 */
const TOP =
  ".pinboard-content-module__gridContainer > .react-grid-layout > .react-grid-item[data-insight-tile-styling]";
const GROUP =
  ".react-grid-item .react-grid-layout > .react-grid-item[data-insight-tile-styling]";

export const LIVEBOARD_LAYOUT_RULES = {
  "@media (max-width: 1024px)": {
    [TOP]: { width: "calc(100% - 48px) !important" },
    [`${TOP}:not([style*="translate(24px,"])`]: { left: "calc(16px - 50%) !important" },
    [GROUP]: { width: "calc(100% - 16px) !important" },
    [`${GROUP}:not([style*="translate(8px,"])`]: { left: "calc(4px - 50%) !important" },
  },
} as unknown as LayoutRules;
