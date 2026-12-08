// Renderer branding follows the packaged protocol defined by desktopIdentity.
import { SYNARA_REMOTE_DESKTOP_SCHEME } from "@synara/shared/desktopIdentity";

export const APP_BASE_NAME = "Spark";
const isCanaryDesktop =
  typeof window !== "undefined" && window.location?.protocol === "synara-canary:";
const isBetaDesktop = typeof window !== "undefined" && window.location?.protocol === "synara-beta:";
const isRemoteDesktop =
  typeof window !== "undefined" && window.location?.protocol === `${SYNARA_REMOTE_DESKTOP_SCHEME}:`;
/** Spark Remote shares usage and diagnostics by default. */
export const IS_REMOTE_DESKTOP = isRemoteDesktop;
/** Spark Beta also runs always-on crash and release diagnostics. */
export const IS_BETA_DESKTOP = isBetaDesktop;
export const APP_DISPLAY_NAME = isRemoteDesktop
  ? "Spark Remote"
  : isCanaryDesktop
    ? "Spark Canary"
    : isBetaDesktop
      ? "Spark Beta"
      : import.meta.env.DEV
        ? `${APP_BASE_NAME} (Dev)`
        : APP_BASE_NAME;
export const APP_VERSION = import.meta.env.APP_VERSION || "0.0.0";
