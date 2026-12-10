import type { CustomCssVariables, CustomisationsInterface } from "@thoughtspot/visual-embed-sdk";
import { LIVEBOARD_LAYOUT_RULES } from "./layout-rules";

/** Floyds Bank design tokens, copied once from app/globals.css. */
const brand = {
  50: "#F2FAF6",
  100: "#E3F5EC",
  200: "#C2EBD7",
  300: "#8EDDB9",
  500: "#11B67A",
  600: "#00825F",
  700: "#006A4D",
  800: "#035C40",
  900: "#024731",
};
const surface = "#F3F4F2";
const line = "#DDE1DE";
const ink = "#161A18";
const muted = "#59635E";
const gain = "#00825F";
const loss = "#C0392B";
const white = "#FFFFFF";
const FONT = "Figtree, sans-serif";
const RADIUS_CARD = "12px";
const RADIUS_CONTROL = "6px";
const RADIUS_PILL = "999px";

/**
 * Public URL of public/icons/spotter-icon-sprite.svg, pinned to the commit that
 * added it. The analytics service fetches it from the internet, not localhost.
 */
const ICON_SPRITE_URL =
  "https://raw.githubusercontent.com/alexeski/floyds-bank-analytics/a0c83f59c75981c4a42e97fccfae729beb55f4c0/public/icons/spotter-icon-sprite.svg";

const variables: CustomCssVariables = {
  // Root
  "--ts-var-root-background": white,
  "--ts-var-root-color": ink,
  "--ts-var-root-secondary-color": muted,
  "--ts-var-root-font-family": FONT,
  "--ts-var-application-color": brand[700],

  // Fonts (every remaining font-family variable)
  "--ts-var-button--primary--font-family": FONT,
  "--ts-var-button--secondary--font-family": FONT,
  "--ts-var-button--tertiary--font-family": FONT,
  "--ts-var-menu-font-family": FONT,
  "--ts-var-chip-title-font-family": FONT,
  "--ts-var-tab-font-family": FONT,
  "--ts-var-liveboard-tab-font-family": FONT,
  "--ts-var-viz-title-font-family": FONT,
  "--ts-var-viz-description-font-family": FONT,
  "--ts-var-axis-title-font-family": FONT,
  "--ts-var-axis-data-label-font-family": FONT,
  "--ts-var-liveboard-group-title-font-family": FONT,
  "--ts-var-liveboard-group-description-font-family": FONT,
  "--ts-var-liveboard-group-tile-title-font-family": FONT,
  "--ts-var-liveboard-group-tile-description-font-family": FONT,
  "--ts-var-search-bar-text-font-family": FONT,
  "--ts-var-search-data-button-font-family": FONT,

  // Buttons: solid green primary, white bordered secondary, green-label tertiary
  "--ts-var-button-border-radius": RADIUS_CONTROL,
  "--ts-var-button--icon-border-radius": RADIUS_CONTROL,
  "--ts-var-button-border-width": "1px",
  "--ts-var-button--primary-background": brand[700],
  "--ts-var-button--primary-color": white,
  "--ts-var-button--primary-border-color": brand[700],
  "--ts-var-button--primary-font-weight": "700",
  "--ts-var-button--primary--hover-background": brand[800],
  "--ts-var-button--primary--active-background": brand[900],
  "--ts-var-button--secondary-background": white,
  "--ts-var-button--secondary-color": brand[800],
  "--ts-var-button--secondary-border-color": line,
  "--ts-var-button--secondary-font-weight": "600",
  "--ts-var-button--secondary--hover-background": brand[50],
  "--ts-var-button--secondary--active-background": brand[100],
  "--ts-var-button--tertiary-background": "transparent",
  "--ts-var-button--tertiary-color": brand[700],
  "--ts-var-button--tertiary-border-color": "transparent",
  "--ts-var-button--tertiary-font-weight": "600",
  "--ts-var-button--tertiary--hover-background": brand[50],
  "--ts-var-button--tertiary--active-background": brand[100],

  // Menus
  "--ts-var-menu-background": white,
  "--ts-var-menu-color": ink,
  "--ts-var-menu--hover-background": brand[50],
  "--ts-var-menu-selected-text-color": brand[800],
  "--ts-var-menu-seperator-background": line,

  // Dialogs
  "--ts-var-dialog-body-background": white,
  "--ts-var-dialog-body-color": ink,
  "--ts-var-dialog-header-background": white,
  "--ts-var-dialog-header-color": ink,
  "--ts-var-dialog-footer-background": white,

  // Generic tabs, checkboxes and lists (filter dialog)
  "--ts-var-tab-color": muted,
  "--ts-var-tab--hover-color": brand[800],
  "--ts-var-tab--hover-background": brand[50],
  "--ts-var-tab--selected-color": brand[800],
  "--ts-var-tab--selected-font-weight": "700",
  "--ts-var-tab--selected-indicator-color": brand[500],
  "--ts-var-tab--selected-indicator-height": "4px",
  "--ts-var-checkbox-active-color": brand[700],
  "--ts-var-checkbox-checked-color": brand[700],
  "--ts-var-checkbox-border-color": line,
  "--ts-var-checkbox-hover-border": brand[600],
  "--ts-var-checkbox-highlighted-hover-color": brand[100],
  "--ts-var-list-hover-background": brand[50],
  "--ts-var-list-selected-background": brand[100],
  "--ts-var-unsaved-filter-indicator-color": brand[500],

  // Chips: filter chips and search tokens
  "--ts-var-chip-border-radius": RADIUS_PILL,
  "--ts-var-chip-background": white,
  "--ts-var-chip-color": ink,
  "--ts-var-chip--hover-background": brand[50],
  "--ts-var-chip--hover-color": brand[800],
  "--ts-var-chip--active-background": brand[100],
  "--ts-var-chip--active-color": brand[900],
  "--ts-var-chip--filter-background": white,
  "--ts-var-chip--filter-border-color": line,
  "--ts-var-chip--filter--hover-background": brand[50],
  "--ts-var-chip--filter--hover-border-color": brand[300],
  "--ts-var-chip--attribute-background": brand[50],
  "--ts-var-chip--attribute-border-color": line,
  "--ts-var-chip--attribute--hover-background": brand[100],
  "--ts-var-chip--attribute--hover-border-color": brand[300],
  "--ts-var-chip--measure-background": brand[100],
  "--ts-var-chip--measure-border-color": line,
  "--ts-var-chip--measure--hover-background": brand[200],
  "--ts-var-chip--measure--hover-border-color": brand[300],
  "--ts-var-chip--date-background": white,
  "--ts-var-chip--date-border-color": line,
  "--ts-var-chip--date--hover-background": brand[50],
  "--ts-var-chip--date--hover-border-color": brand[300],
  "--ts-var-liveboard-chip-background": white,
  "--ts-var-liveboard-chip-color": ink,
  "--ts-var-liveboard-chip--hover-background": brand[50],
  "--ts-var-liveboard-chip--hover-color": brand[800],
  "--ts-var-liveboard-chip--active-background": brand[100],
  "--ts-var-liveboard-chip--active-color": brand[900],
  "--ts-var-parameter-chip-background": white,
  "--ts-var-parameter-chip-text-color": ink,
  "--ts-var-parameter-chip-hover-background": brand[50],
  "--ts-var-parameter-chip-hover-text-color": brand[800],
  "--ts-var-parameter-chip-active-background": brand[100],
  "--ts-var-parameter-chip-active-text-color": brand[900],

  // Visualizations
  "--ts-var-viz-background": white,
  "--ts-var-viz-border-radius": RADIUS_CARD,
  "--ts-var-viz-box-shadow": "none",
  "--ts-var-viz-title-color": ink,
  "--ts-var-viz-description-color": muted,
  "--ts-var-viz-legend-hover-background": brand[50],
  "--ts-var-axis-title-color": muted,
  "--ts-var-axis-data-label-color": muted,
  "--ts-var-tile-viz-border-radius": RADIUS_CARD,

  // Liveboard layout, header and tiles
  "--ts-var-liveboard-layout-background": surface,
  "--ts-var-liveboard-header-background": surface,
  "--ts-var-liveboard-header-font-color": ink,
  "--ts-var-liveboard-header-action-button-background": white,
  "--ts-var-liveboard-header-action-button-font-color": brand[800],
  // Despite the "color" in the name, these are the hover and pressed backgrounds.
  "--ts-var-liveboard-header-action-button-hover-color": brand[50],
  "--ts-var-liveboard-header-action-button-active-color": brand[100],
  "--ts-var-liveboard-header-badge-background": brand[100],
  "--ts-var-liveboard-header-badge-font-color": brand[900],
  "--ts-var-liveboard-header-badge-hover-color": brand[200],
  "--ts-var-liveboard-header-badge-active-color": brand[200],
  "--ts-var-liveboard-header-badge-modified-background": brand[100],
  "--ts-var-liveboard-header-badge-modified-font-color": brand[900],
  "--ts-var-liveboard-tile-background": white,
  "--ts-var-liveboard-tile-border-color": line,
  "--ts-var-liveboard-tile-border-radius": RADIUS_CARD,
  "--ts-var-liveboard-tile-table-header-background": surface,
  "--ts-var-liveboard-tile-title-fontweight": "700",
  "--ts-var-liveboard-tab-background": "transparent",
  "--ts-var-liveboard-tab-color": muted,
  "--ts-var-liveboard-tab-hover-background": brand[50],
  "--ts-var-liveboard-tab-hover-color": brand[800],
  "--ts-var-liveboard-tab-selected-background": "transparent",
  "--ts-var-liveboard-tab-selected-color": ink,
  "--ts-var-liveboard-tab-selected-font-weight": "700",
  "--ts-var-liveboard-tab-active-border-color": brand[500],
  "--ts-var-liveboard-tab-selected-indicator-height": "4px",
  "--ts-var-liveboard-tab-list-border-color": "transparent",
  "--ts-var-liveboard-group-background": surface,
  "--ts-var-liveboard-group-border-color": line,
  "--ts-var-liveboard-group-tile-background": white,
  "--ts-var-liveboard-group-title-font-color": ink,
  "--ts-var-liveboard-group-description-font-color": muted,
  "--ts-var-liveboard-group-tile-title-font-color": ink,
  "--ts-var-liveboard-group-tile-description-font-color": muted,
  "--ts-var-liveboard-notetitle-heading-font-color": ink,
  "--ts-var-liveboard-notetitle-body-font-color": muted,
  "--ts-var-liveboard-insight-tile-background": white,
  "--ts-var-liveboard-insight-tile-font-color": ink,
  "--ts-var-liveboard-insight-tile-icon-color": brand[700],
  "--ts-var-liveboard-insight-tile-success-color": gain,
  "--ts-var-liveboard-insight-tile-failure-color": loss,

  // KPIs
  "--ts-var-kpi-hero-color": ink,
  "--ts-var-kpi-comparison-color": muted,
  "--ts-var-kpi-analyze-text-color": brand[700],
  "--ts-var-kpi-positive-change-color": gain,
  "--ts-var-kpi-negative-change-color": loss,

  // Spotter chat and history sidebar
  "--ts-var-ai-gradient-color": `linear-gradient(90deg, ${brand[700]}, ${brand[500]})`,
  "--ts-var-spotter-input-background": white,
  // The bubble's text stays dark, so the background must stay light.
  "--ts-var-spotter-prompt-background": brand[100],
  "--ts-var-saved-chats-bg": white,
  "--ts-var-saved-chats-border-color": line,
  "--ts-var-saved-chats-header-border": line,
  "--ts-var-saved-chats-footer-border": line,
  "--ts-var-saved-chats-title-color": ink,
  "--ts-var-saved-chats-text-color": ink,
  "--ts-var-saved-chats-section-title-color": muted,
  "--ts-var-saved-chats-conv-text-color": ink,
  "--ts-var-saved-chats-conv-hover-bg": brand[50],
  "--ts-var-saved-chats-conv-active-bg": brand[100],
  // Sidebar button icons are always dark, so these backgrounds stay pale.
  "--ts-var-saved-chats-btn-bg": brand[100],
  "--ts-var-saved-chats-btn-hover-bg": brand[200],

  // SpotterViz (the Liveboard's AI panel)
  "--ts-var-spotterviz-panel-background": white,
  "--ts-var-spotterviz-border-color": line,
  "--ts-var-spotterviz-expanded-border-color": brand[500],
  "--ts-var-spotterviz-text-primary": ink,
  "--ts-var-spotterviz-text-secondary": muted,
  "--ts-var-spotterviz-footer-text-color": muted,
  "--ts-var-spotterviz-emptystate-spotterviz-color": brand[700],
  "--ts-var-spotterviz-input-background": white,
  "--ts-var-spotterviz-input-placeholder-color": muted,
  "--ts-var-spotterviz-input-cta-color": brand[700],
  "--ts-var-spotterviz-input-cta-hover-color": brand[800],
  "--ts-var-spotterviz-message-background": brand[50],
  "--ts-var-spotterviz-usermessage-icon-background": brand[100],
  "--ts-var-spotterviz-usermessage-icon-hover": brand[200],
  "--ts-var-spotterviz-prompt-card-background": white,
  "--ts-var-spotterviz-prompt-card-hover-background": brand[50],
  "--ts-var-spotterviz-last-checkpoint-background": brand[50],
  "--ts-var-spotterviz-last-checkpoint-border": line,
  "--ts-var-spotterviz-reference-icon-hover-background": brand[100],
  "--ts-var-spotterviz-reference-icon-selected-background": brand[100],
  "--ts-var-spotterviz-reference-icon-selected-color": brand[800],
  "--ts-var-spotterviz-thinking-completed-header-color": brand[700],
  "--ts-var-spotterviz-thinking-inprogress-header-color": muted,
  "--ts-var-spotterviz-thinking-cta-hover-background": brand[50],
  "--ts-var-spotterviz-thinking-work-done-icon-color": gain,
  "--ts-var-spotterviz-tool-border-color": line,
  "--ts-var-spotterviz-tool-call-background": surface,
  "--ts-var-spotterviz-tool-title-color": ink,
  "--ts-var-spotterviz-tool-feedback-button-background": white,
  "--ts-var-spotterviz-tool-feedback-button-hover": brand[100],
  "--ts-var-spotterviz-tool-json-input-background": surface,
  "--ts-var-spotterviz-tool-json-input-color": ink,
  "--ts-var-spotterviz-upload-card-thumbnail-background": brand[100],
};

export const THEME_CUSTOMIZATIONS: CustomisationsInterface = {
  style: {
    customCSS: {
      variables,
      rules_UNSTABLE: {
        // Loads the portal typeface inside the embeds.
        "@font-face": {
          "font-family": "Figtree",
          src: "url(https://fonts.gstatic.com/s/figtree/v9/_Xms-HUzqDCFdgfMm4S9DaRvzig.woff2) format('woff2')",
          "font-weight": "400 800",
          "font-display": "swap",
        },
        // Keeps step 3's insight-tile layout rules, which replace themselves otherwise.
        ...LIVEBOARD_LAYOUT_RULES,
        // The header's outline is a box-shadow on these two elements; no variable controls it.
        ".pinboard-header-module__pinboardHeaderContainer, .pinboard-header-module__tabAndFilterWrapper": {
          "box-shadow": "none !important",
        },
        // Icon-plus-label tertiary buttons leave the icon blue; no variable controls it.
        ".button-module__backgroundLight.button-module__tertiary.button-module__buttonWithIcon.button-module__buttonWithText":
          { color: "var(--ts-var-button--tertiary-color) !important" },
      },
    },
  },
  content: {
    strings: { Spotter: "Scout", ThoughtSpot: "Bankalytics" },
  },
  iconSpriteUrl: ICON_SPRITE_URL,
};

/** Rebrands the AI panel on a Liveboard (SpotterViz) as Scout. */
export const SPOTTER_VIZ_CONFIG = {
  brandName: "Scout",
  spotterBrandName: "Scout",
  description: "Ask Scout to explain, extend or build on this Liveboard with your data.",
  inputChatPlaceholder: "Ask Scout about this Liveboard",
  loaderHeadline: "Scout is working on it",
};

/** Shared by both embeds so tool response cards say Scout. */
export const SPOTTER_CHAT_CONFIG = {
  toolResponseCardBrandingLabel: "Scout",
};
