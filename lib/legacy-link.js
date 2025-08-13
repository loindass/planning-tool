// lib/legacy-link.js
import React from "react";
// IMPORTANT: import the real internal Link to avoid alias recursion
import NextLink from "next/dist/client/link.js";

// Re-export named exports (types, etc.) from the internal module
export * from "next/dist/client/link.js";

/**
 * Wrapper that forces legacyBehavior so <Link><a>...</a></Link> works.
 */
export default function Link(props) {
  return <NextLink legacyBehavior {...props} />;
}
