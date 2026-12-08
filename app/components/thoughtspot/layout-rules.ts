import type { CustomisationsInterface } from "@thoughtspot/visual-embed-sdk";

type CustomCssRules = NonNullable<
  NonNullable<NonNullable<CustomisationsInterface["style"]>["customCSS"]>["rules_UNSTABLE"]
>;

const TOP_INSIGHT =
  ".pinboard-content-module__gridContainer > .react-grid-layout > .react-grid-item[data-insight-tile-styling]";
const GROUP_INSIGHT =
  ".react-grid-item .react-grid-layout > .react-grid-item[data-insight-tile-styling]";

/**
 * At 1024px and below, Liveboards switch to the two-column layout and every
 * tile takes one column, so an AI insight tile fills only half its row.
 * These rules stretch insight tiles across the row from the left edge:
 * 24px gutters at the top level, 8px inside a group. A tile placed in the
 * right column is moved back to the left edge: that column starts at half
 * the container plus 8px (top level) or 4px (in a group). Tiles are
 * absolutely positioned with inline widths and transforms, hence !important.
 *
 * The selectors are ThoughtSpot internals (rules_UNSTABLE), so recheck them
 * after an upgrade. The SDK types rules as flat selector maps; the nested
 * @media block is applied as written, so the type is widened here.
 */
export const LIVEBOARD_LAYOUT_RULES = {
  "@media (max-width: 1024px)": {
    [TOP_INSIGHT]: { width: "calc(100% - 48px) !important" },
    [`${TOP_INSIGHT}:not([style*="translate(24px,"])`]: { left: "calc(16px - 50%) !important" },
    [GROUP_INSIGHT]: { width: "calc(100% - 16px) !important" },
    [`${GROUP_INSIGHT}:not([style*="translate(8px,"])`]: { left: "calc(4px - 50%) !important" },
  },
} as unknown as CustomCssRules;
